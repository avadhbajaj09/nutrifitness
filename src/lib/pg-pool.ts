import { Pool, types } from 'pg';

// Ensure numeric (OID 1700) and int8 (OID 20) match Supabase PostgREST JSON numbers
let parsersConfigured = false;
function configurePgParsers() {
  if (parsersConfigured) return;
  parsersConfigured = true;
  types.setTypeParser(1700, (val: string) => (val === null ? null : parseFloat(val)));
  types.setTypeParser(20, (val: string) => {
    if (val === null) return null;
    const n = Number(val);
    return Number.isSafeInteger(n) ? n : val;
  });
}

declare global {
  // eslint-disable-next-line no-var
  var __nfPgPool: Pool | undefined;
}

export function getPgPool(): Pool {
  configurePgParsers();

  if (globalThis.__nfPgPool) {
    return globalThis.__nfPgPool;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Missing DATABASE_URL environment variable for direct PostgreSQL connection');
  }

  const isLocal =
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1');

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  pool.on('error', (err) => {
    console.error('[PG Pool] Unexpected idle client error:', err.message);
  });

  globalThis.__nfPgPool = pool;
  return pool;
}

export function hasDirectPgConfig(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}
