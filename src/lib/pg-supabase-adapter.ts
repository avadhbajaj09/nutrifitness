import { getPgPool } from './pg-pool';

/**
 * Direct PostgreSQL drop-in adapter implementing the Supabase JS QueryBuilder & RPC
 * interface over `pg.Pool` (`DATABASE_URL` port 5432).
 *
 * Used server-side so API routes, Admin panel, POS, Checkout, and Webhooks bypass
 * Supabase's HTTP REST gateway (`402 exceed_cached_egress_quota`) with zero changes
 * to route handlers or SQL RPC logic.
 */

const SAFE_IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertIdent(name: string): string {
  if (!SAFE_IDENT_RE.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

// Known text[] array columns in public schema (all other arrays/objects are jsonb)
const ARRAY_COLUMNS = new Set<string>([
  'country_groups.countries',
  'emails.to_emails',
  'emails.cc_emails',
  'emails.bcc_emails',
]);

// Known UUID columns where non-UUID equality checks should yield FALSE rather than crashing PG
const UUID_COLUMNS = new Set<string>([
  'products.id',
  'product_variants.id',
  'product_variants.product_id',
  'product_stock.id',
  'product_stock.product_id',
  'product_stock.variant_id',
  'orders.id',
  'hero_banners.id',
  'emails.id',
  'inventory_ledger.id',
  'inventory_ledger.product_id',
  'inventory_ledger.variant_id',
  'inventory_reservations.id',
  'inventory_reservations.product_id',
  'inventory_reservations.variant_id',
  'stock_change_log.id',
  'stock_change_log.product_id',
  'stock_change_log.variant_id',
  'fulfillment_shipments.id',
  'fulfillment_shipments.order_id',
]);

function serializeParam(table: string, col: string, val: any): any {
  if (val === undefined) return null;
  if (val === null) return null;
  if (val instanceof Date) return val.toISOString();
  if (Buffer.isBuffer(val)) return val;
  if (ARRAY_COLUMNS.has(`${table}.${col}`) && Array.isArray(val)) {
    return val;
  }
  if (typeof val === 'object') {
    return JSON.stringify(val);
  }
  return val;
}

interface FilterClause {
  sql: string;
  params: any[];
}

interface EmbeddedRelation {
  table: string;
  columns: string[];
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inQuote = false;
  let current = '';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '"' && str[i - 1] !== '\\') {
      inQuote = !inQuote;
      current += ch;
    } else if (!inQuote && ch === '(') {
      depth++;
      current += ch;
    } else if (!inQuote && ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (!inQuote && depth === 0 && ch === ',') {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseSelectSpec(selectStr: string): {
  baseCols: string[];
  relations: EmbeddedRelation[];
} {
  const tokens = splitTopLevelCommas(selectStr || '*');
  const baseCols: string[] = [];
  const relations: EmbeddedRelation[] = [];

  for (const tok of tokens) {
    const relMatch = tok.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*)\)$/);
    if (relMatch) {
      const relTable = relMatch[1];
      const inner = relMatch[2].trim();
      const relCols = inner === '*' ? ['*'] : splitTopLevelCommas(inner).map((c) => c.trim());
      relations.push({ table: relTable, columns: relCols });
    } else if (tok === '*') {
      baseCols.push('*');
    } else {
      // Handle optional alias "alias:col" -> "col AS alias" or plain col
      const colClean = tok.split('::')[0].trim();
      baseCols.push(colClean);
    }
  }

  if (baseCols.length === 0) baseCols.push('*');
  return { baseCols, relations };
}

function parseOrListString(rawList: string): string[] {
  // Parses '("abandoned","payment_failed","cancelled","pending")' or '(a,b,c)'
  const trimmed = rawList.trim();
  const inner = trimmed.startsWith('(') && trimmed.endsWith(')')
    ? trimmed.slice(1, -1)
    : trimmed;
  if (!inner) return [];
  return splitTopLevelCommas(inner).map((s) => s.replace(/^"(.*)"$/, '$1').trim());
}

type OpMode = 'select' | 'insert' | 'update' | 'upsert' | 'delete';

class PgQueryBuilder implements PromiseLike<{ data: any; error: any; count?: number | null }> {
  private table: string;
  private mode: OpMode = 'select';
  private selectStr = '*';
  private selectOpts: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean } = {};
  private returnSelect = false;
  private payload: any = null;
  private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private filters: ((offset: number) => FilterClause)[] = [];
  private orders: { col: string; ascending: boolean; nullsFirst?: boolean }[] = [];
  private limitCount: number | null = null;
  private offsetCount: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  constructor(table: string) {
    assertIdent(table);
    this.table = table;
  }

  select(columns = '*', options?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean }) {
    this.selectStr = columns || '*';
    if (options) this.selectOpts = options;
    if (this.mode !== 'select') {
      this.returnSelect = true;
    }
    return this;
  }

  insert(values: any) {
    this.mode = 'insert';
    this.payload = values;
    return this;
  }

  update(values: any) {
    this.mode = 'update';
    this.payload = values;
    return this;
  }

  upsert(values: any, options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.mode = 'upsert';
    this.payload = values;
    if (options) this.upsertOpts = options;
    return this;
  }

  delete() {
    this.mode = 'delete';
    return this;
  }

  private pushFilter(fn: (offset: number) => FilterClause) {
    this.filters.push(fn);
    return this;
  }

  private buildSimpleCmp(col: string, op: string, val: any, paramIdx: number): FilterClause {
    const qCol = assertIdent(col);
    const isUuidCol = UUID_COLUMNS.has(`${this.table}.${col}`);

    if (op === 'IS' || op === 'IS NOT') {
      if (val === null) {
        return { sql: `${qCol} ${op} NULL`, params: [] };
      }
      return { sql: `${qCol} ${op} ${val ? 'TRUE' : 'FALSE'}`, params: [] };
    }

    if (isUuidCol && (op === '=' || op === '!=' || op === '<>')) {
      if (typeof val !== 'string' || !UUID_RE.test(val)) {
        return { sql: op === '=' ? 'FALSE' : 'TRUE', params: [] };
      }
    }

    if (op === 'ILIKE' || op === 'LIKE') {
      return { sql: `${qCol}::text ${op} $${paramIdx}`, params: [String(val)] };
    }

    return { sql: `${qCol} ${op} $${paramIdx}`, params: [serializeParam(this.table, col, val)] };
  }

  eq(col: string, val: any) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, '=', val, idx));
  }

  neq(col: string, val: any) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, '<>', val, idx));
  }

  gt(col: string, val: any) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, '>', val, idx));
  }

  gte(col: string, val: any) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, '>=', val, idx));
  }

  lt(col: string, val: any) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, '<', val, idx));
  }

  lte(col: string, val: any) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, '<=', val, idx));
  }

  like(col: string, pattern: string) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, 'LIKE', pattern, idx));
  }

  ilike(col: string, pattern: string) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, 'ILIKE', pattern, idx));
  }

  is(col: string, val: null | boolean) {
    return this.pushFilter((idx) => this.buildSimpleCmp(col, 'IS', val, idx));
  }

  in(col: string, values: any[]) {
    return this.pushFilter((idx) => {
      if (!Array.isArray(values) || values.length === 0) {
        return { sql: 'FALSE', params: [] };
      }
      const qCol = assertIdent(col);
      const isUuidCol = UUID_COLUMNS.has(`${this.table}.${col}`);
      const filtered = isUuidCol
        ? values.filter((v) => typeof v === 'string' && UUID_RE.test(v))
        : values;

      if (filtered.length === 0) {
        return { sql: 'FALSE', params: [] };
      }
      const placeholders = filtered.map((_, i) => `$${idx + i}`).join(', ');
      return {
        sql: `${qCol} IN (${placeholders})`,
        params: filtered.map((v) => serializeParam(this.table, col, v)),
      };
    });
  }

  contains(col: string, val: any) {
    return this.pushFilter((idx) => {
      const qCol = assertIdent(col);
      if (ARRAY_COLUMNS.has(`${this.table}.${col}`)) {
        return { sql: `${qCol} @> $${idx}::text[]`, params: [Array.isArray(val) ? val : [val]] };
      }
      return { sql: `${qCol} @> $${idx}::jsonb`, params: [JSON.stringify(val)] };
    });
  }

  not(col: string, op: string, val: any) {
    return this.pushFilter((idx) => {
      const qCol = assertIdent(col);
      const normOp = op.toLowerCase();
      if (normOp === 'is') {
        if (val === null) return { sql: `${qCol} IS NOT NULL`, params: [] };
        return { sql: `${qCol} IS NOT ${val ? 'TRUE' : 'FALSE'}`, params: [] };
      }
      if (normOp === 'in') {
        const list = Array.isArray(val) ? val : parseOrListString(String(val));
        if (list.length === 0) return { sql: 'TRUE', params: [] };
        const placeholders = list.map((_, i) => `$${idx + i}`).join(', ');
        return {
          sql: `(${qCol} IS NULL OR ${qCol} NOT IN (${placeholders}))`,
          params: list,
        };
      }
      if (normOp === 'eq') {
        return { sql: `${qCol} IS DISTINCT FROM $${idx}`, params: [serializeParam(this.table, col, val)] };
      }
      if (normOp === 'ilike') {
        return { sql: `${qCol}::text NOT ILIKE $${idx}`, params: [String(val)] };
      }
      return { sql: `NOT (${qCol} = $${idx})`, params: [serializeParam(this.table, col, val)] };
    });
  }

  or(expr: string) {
    return this.pushFilter((startIdx) => {
      const parts = splitTopLevelCommas(expr);
      const subClauses: string[] = [];
      const params: any[] = [];
      let idx = startIdx;

      for (const part of parts) {
        // Format: col.not.is.null or col.op.value
        const dot1 = part.indexOf('.');
        if (dot1 <= 0) continue;
        const col = part.slice(0, dot1).trim();
        const rest = part.slice(dot1 + 1);
        const qCol = assertIdent(col);

        if (rest.startsWith('not.')) {
          const rest2 = rest.slice(4);
          const dot2 = rest2.indexOf('.');
          const op = rest2.slice(0, dot2).toLowerCase();
          const valRaw = rest2.slice(dot2 + 1);
          if (op === 'is' && valRaw === 'null') {
            subClauses.push(`${qCol} IS NOT NULL`);
          } else if (op === 'eq') {
            subClauses.push(`${qCol} IS DISTINCT FROM $${idx}`);
            params.push(parseScalarOrVal(valRaw));
            idx++;
          }
          continue;
        }

        const dot2 = rest.indexOf('.');
        if (dot2 <= 0) continue;
        const op = rest.slice(0, dot2).toLowerCase();
        const valRaw = rest.slice(dot2 + 1);

        if (op === 'is') {
          if (valRaw === 'null') subClauses.push(`${qCol} IS NULL`);
          else if (valRaw === 'true') subClauses.push(`${qCol} IS TRUE`);
          else if (valRaw === 'false') subClauses.push(`${qCol} IS FALSE`);
        } else if (op === 'ilike') {
          subClauses.push(`${qCol}::text ILIKE $${idx}`);
          params.push(valRaw);
          idx++;
        } else if (op === 'like') {
          subClauses.push(`${qCol}::text LIKE $${idx}`);
          params.push(valRaw);
          idx++;
        } else if (op === 'eq') {
          const parsedVal = parseScalarOrVal(valRaw);
          if (UUID_COLUMNS.has(`${this.table}.${col}`) && (typeof parsedVal !== 'string' || !UUID_RE.test(parsedVal))) {
            subClauses.push('FALSE');
          } else {
            subClauses.push(`${qCol} = $${idx}`);
            params.push(parsedVal);
            idx++;
          }
        } else if (op === 'neq') {
          subClauses.push(`${qCol} <> $${idx}`);
          params.push(parseScalarOrVal(valRaw));
          idx++;
        } else if (op === 'gte') {
          subClauses.push(`${qCol} >= $${idx}`);
          params.push(parseScalarOrVal(valRaw));
          idx++;
        } else if (op === 'lte') {
          subClauses.push(`${qCol} <= $${idx}`);
          params.push(parseScalarOrVal(valRaw));
          idx++;
        }
      }

      if (subClauses.length === 0) {
        return { sql: 'TRUE', params: [] };
      }
      return { sql: `(${subClauses.join(' OR ')})`, params };
    });
  }

  order(col: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    assertIdent(col);
    this.orders.push({
      col,
      ascending: options?.ascending !== false,
      nullsFirst: options?.nullsFirst,
    });
    return this;
  }

  limit(n: number) {
    this.limitCount = Math.max(0, Math.floor(n));
    return this;
  }

  range(from: number, to: number) {
    const start = Math.max(0, Math.floor(from));
    const end = Math.max(start, Math.floor(to));
    this.offsetCount = start;
    this.limitCount = end - start + 1;
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle() {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private compileWhere(startIdx = 1): { whereSql: string; params: any[]; nextIdx: number } {
    if (this.filters.length === 0) {
      return { whereSql: '', params: [], nextIdx: startIdx };
    }
    const clauses: string[] = [];
    const params: any[] = [];
    let idx = startIdx;

    for (const buildFn of this.filters) {
      const c = buildFn(idx);
      clauses.push(c.sql);
      params.push(...c.params);
      idx += c.params.length;
    }

    return {
      whereSql: `WHERE ${clauses.join(' AND ')}`,
      params,
      nextIdx: idx,
    };
  }

  private compileOrderBy(): string {
    if (this.orders.length === 0) return '';
    const parts = this.orders.map((o) => {
      const dir = o.ascending ? 'ASC' : 'DESC';
      const nulls = o.nullsFirst === true ? ' NULLS FIRST' : o.nullsFirst === false ? ' NULLS LAST' : '';
      return `${assertIdent(o.col)} ${dir}${nulls}`;
    });
    return `ORDER BY ${parts.join(', ')}`;
  }

  private async attachRelations(rows: any[], relations: EmbeddedRelation[]): Promise<any[]> {
    if (rows.length === 0 || relations.length === 0) return rows;
    const pool = getPgPool();

    for (const rel of relations) {
      const relTable = rel.table;
      const colsSql = rel.columns.includes('*')
        ? '*'
        : Array.from(new Set(['id', ...(relTable === 'product_variants' || relTable === 'product_stock' ? ['product_id'] : []), ...rel.columns]))
            .map(assertIdent)
            .join(', ');

      // Case 1: Child collection on products (product_variants, product_stock)
      if (this.table === 'products' && (relTable === 'product_variants' || relTable === 'product_stock')) {
        const ids = rows.map((r) => r.id).filter(Boolean);
        if (ids.length === 0) {
          for (const r of rows) r[relTable] = [];
          continue;
        }
        const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
        const { rows: childRows } = await pool.query(
          `SELECT ${colsSql} FROM ${assertIdent(relTable)} WHERE "product_id" IN (${placeholders})`,
          ids
        );
        const byProd = new Map<string, any[]>();
        for (const c of childRows) {
          if (!byProd.has(c.product_id)) byProd.set(c.product_id, []);
          byProd.get(c.product_id)!.push(c);
        }
        for (const r of rows) {
          r[relTable] = byProd.get(r.id) || [];
        }
      }
      // Case 2: Many-to-one parent product lookup (inventory_ledger / stock_change_log -> products)
      else if (relTable === 'products') {
        const prodIds = Array.from(new Set(rows.map((r) => r.product_id).filter(Boolean)));
        if (prodIds.length === 0) {
          for (const r of rows) r.products = null;
          continue;
        }
        const placeholders = prodIds.map((_, i) => `$${i + 1}`).join(', ');
        const { rows: prodRows } = await pool.query(
          `SELECT ${colsSql} FROM "products" WHERE "id" IN (${placeholders})`,
          prodIds
        );
        const byId = new Map(prodRows.map((p) => [p.id, p]));
        for (const r of rows) {
          r.products = r.product_id ? (byId.get(r.product_id) || null) : null;
        }
      }
      // Case 3: Many-to-one variant lookup (inventory_ledger / stock_change_log -> product_variants)
      else if (relTable === 'product_variants') {
        const varIds = Array.from(new Set(rows.map((r) => r.variant_id).filter(Boolean)));
        if (varIds.length === 0) {
          for (const r of rows) r.product_variants = null;
          continue;
        }
        const placeholders = varIds.map((_, i) => `$${i + 1}`).join(', ');
        const { rows: varRows } = await pool.query(
          `SELECT ${colsSql} FROM "product_variants" WHERE "id" IN (${placeholders})`,
          varIds
        );
        const byId = new Map(varRows.map((v) => [v.id, v]));
        for (const r of rows) {
          r.product_variants = r.variant_id ? (byId.get(r.variant_id) || null) : null;
        }
      }
    }

    return rows;
  }

  private formatSingleResult(rows: any[], count: number | null) {
    if (this.singleMode === 'single') {
      if (!rows || rows.length === 0) {
        return { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, count };
      }
      return { data: rows[0], error: null, count };
    }
    if (this.singleMode === 'maybeSingle') {
      return { data: rows?.[0] ?? null, error: null, count };
    }
    return { data: rows, error: null, count };
  }

  async execute(): Promise<{ data: any; error: any; count?: number | null }> {
    const pool = getPgPool();
    const qTable = assertIdent(this.table);

    try {
      if (this.mode === 'select') {
        const { baseCols, relations } = parseSelectSpec(this.selectStr);
        const { whereSql, params } = this.compileWhere(1);

        let exactCount: number | null = null;
        if (this.selectOpts.count === 'exact' || this.selectOpts.head) {
          const countRes = await pool.query(
            `SELECT COUNT(*)::int AS cnt FROM ${qTable} ${whereSql}`,
            params
          );
          exactCount = Number(countRes.rows[0]?.cnt ?? 0);
          if (this.selectOpts.head) {
            return { data: null, error: null, count: exactCount };
          }
        }

        const selectColsSql = baseCols.includes('*')
          ? '*'
          : baseCols.map(assertIdent).join(', ');

        const orderSql = this.compileOrderBy();
        const limitSql = this.limitCount !== null ? `LIMIT ${this.limitCount}` : '';
        const offsetSql = this.offsetCount !== null ? `OFFSET ${this.offsetCount}` : '';

        const sql = `SELECT ${selectColsSql} FROM ${qTable} ${whereSql} ${orderSql} ${limitSql} ${offsetSql}`;
        const { rows } = await pool.query(sql, params);

        if (relations.length > 0 && rows.length > 0) {
          await this.attachRelations(rows, relations);
        }

        return this.formatSingleResult(rows, exactCount);
      }

      if (this.mode === 'insert') {
        const inputRows = Array.isArray(this.payload) ? this.payload : [this.payload];
        const inserted: any[] = [];
        for (const item of inputRows) {
          const entries = Object.entries(item || {}).filter(([, v]) => v !== undefined);
          if (entries.length === 0) continue;
          const colsSql = entries.map(([k]) => assertIdent(k)).join(', ');
          const valsSql = entries.map((_, i) => `$${i + 1}`).join(', ');
          const params = entries.map(([k, v]) => serializeParam(this.table, k, v));
          const { rows } = await pool.query(
            `INSERT INTO ${qTable} (${colsSql}) VALUES (${valsSql}) RETURNING *`,
            params
          );
          if (rows[0]) inserted.push(rows[0]);
        }
        if (!this.returnSelect && this.singleMode === 'none') {
          return { data: inserted, error: null };
        }
        return this.formatSingleResult(inserted, inserted.length);
      }

      if (this.mode === 'upsert') {
        const inputRows = Array.isArray(this.payload) ? this.payload : [this.payload];
        let rawConflict = this.upsertOpts.onConflict || 'id';
        if (this.table === 'product_stock' && rawConflict.replace(/\s/g, '') === 'product_id,origin_id') {
          rawConflict = 'product_id,variant_id,origin_id';
        }
        const conflictCols = rawConflict.split(',').map((s) => s.trim()).filter(Boolean);
        const conflictSql = conflictCols.map(assertIdent).join(', ');

        const upserted: any[] = [];
        for (const item of inputRows) {
          const rowCopy = { ...(item || {}) };
          if (this.table === 'product_stock' && !('variant_id' in rowCopy)) {
            rowCopy.variant_id = null;
          }
          const entries = Object.entries(rowCopy).filter(([, v]) => v !== undefined);
          if (entries.length === 0) continue;
          const colsSql = entries.map(([k]) => assertIdent(k)).join(', ');
          const valsSql = entries.map((_, i) => `$${i + 1}`).join(', ');
          const params = entries.map(([k, v]) => serializeParam(this.table, k, v));

          const updateCols = entries
            .map(([k]) => k)
            .filter((k) => !conflictCols.includes(k));

          let conflictAction = 'DO NOTHING';
          if (!this.upsertOpts.ignoreDuplicates && updateCols.length > 0) {
            const setSql = updateCols.map((k) => `${assertIdent(k)} = EXCLUDED.${assertIdent(k)}`).join(', ');
            conflictAction = `DO UPDATE SET ${setSql}`;
          }

          const { rows } = await pool.query(
            `INSERT INTO ${qTable} (${colsSql}) VALUES (${valsSql}) ON CONFLICT (${conflictSql}) ${conflictAction} RETURNING *`,
            params
          );
          if (rows[0]) upserted.push(rows[0]);
        }
        if (!this.returnSelect && this.singleMode === 'none') {
          return { data: upserted, error: null };
        }
        return this.formatSingleResult(upserted, upserted.length);
      }

      if (this.mode === 'update') {
        const entries = Object.entries(this.payload || {}).filter(([, v]) => v !== undefined);
        if (entries.length === 0) {
          return { data: [], error: null };
        }
        const setClauses = entries.map(([k], i) => `${assertIdent(k)} = $${i + 1}`).join(', ');
        const setParams = entries.map(([k, v]) => serializeParam(this.table, k, v));
        const { whereSql, params: whereParams } = this.compileWhere(setParams.length + 1);

        const { rows } = await pool.query(
          `UPDATE ${qTable} SET ${setClauses} ${whereSql} RETURNING *`,
          [...setParams, ...whereParams]
        );
        if (!this.returnSelect && this.singleMode === 'none') {
          return { data: rows, error: null };
        }
        return this.formatSingleResult(rows, rows.length);
      }

      if (this.mode === 'delete') {
        const { whereSql, params } = this.compileWhere(1);
        const { rows } = await pool.query(
          `DELETE FROM ${qTable} ${whereSql} RETURNING *`,
          params
        );
        if (!this.returnSelect && this.singleMode === 'none') {
          return { data: rows, error: null };
        }
        return this.formatSingleResult(rows, rows.length);
      }

      return { data: null, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: {
          code: err?.code || 'PG_ERROR',
          message: err?.message || 'PostgreSQL query failed',
          details: err?.detail,
          hint: err?.hint,
        },
        count: null,
      };
    }
  }

  then<TResult1 = { data: any; error: any; count?: number | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: any; count?: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

function parseScalarOrVal(raw: string): any {
  const unquoted = raw.replace(/^"(.*)"$/, '$1');
  if (unquoted === 'true') return true;
  if (unquoted === 'false') return false;
  if (unquoted === 'null') return null;
  return unquoted;
}

export function createDirectPgSupabaseClient() {
  return {
    from(table: string) {
      return new PgQueryBuilder(table);
    },
    async rpc(fnName: string, args: Record<string, any> = {}) {
      assertIdent(fnName);
      const pool = getPgPool();

      try {
        const entries = Object.entries(args || {}).filter(([, v]) => v !== undefined);
        const namedArgsSql = entries
          .map(([k], i) => {
            assertIdent(k);
            return `"${k}" => $${i + 1}`;
          })
          .join(', ');
        const params = entries.map(([, v]) =>
          v !== null && typeof v === 'object' && !(v instanceof Date)
            ? JSON.stringify(v)
            : v
        );

        const sql = `SELECT "public".${assertIdent(fnName)}(${namedArgsSql}) AS res`;
        const { rows } = await pool.query(sql, params);
        const data = rows?.[0]?.res ?? null;
        return { data, error: null };
      } catch (err: any) {
        return {
          data: null,
          error: {
            code: err?.code || 'PG_RPC_ERROR',
            message: err?.message || `RPC ${fnName} failed`,
            details: err?.detail,
            hint: err?.hint,
          },
        };
      }
    },
  };
}
