import type { CoachLocale } from './foods';
import { trCoachPdf } from './i18n';
import type { MacroTotals, PlannedDay, ShoppingItem } from './calculator';

export interface CoachPdfProductItem {
  name: string;
  desc: string;
  price?: number;
  url?: string | null;
}

export interface CoachPdfModel {
  goal: string;
  diet: string;
  target: number | null;
  days: PlannedDay[];
  shopping: ShoppingItem[];
  products: CoachPdfProductItem[];
}

/**
 * Generates the free 7-day A4 multi-page PDF locally in the browser.
 * Preserves exact PDF layout, copy, USDA notices, and links from guide*.js.
 * No personal data leaves the browser.
 */
export function buildFreeCoachPdf(model: CoachPdfModel, locale: CoachLocale): Uint8Array {
  const W = 595;
  const H = 842;
  const objects: Array<string | null> = [null];
  const pages: number[] = [];

  const add = (s: string) => {
    objects.push(s);
    return objects.length - 1;
  };

  const catalog = add('');
  const tree = add('');
  const reg = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const clean = (s: unknown) =>
    String(s ?? '')
      .replace(/[’‘]/g, "'")
      .replace(/[–—]/g, '-')
      .replace(/œ/g, 'oe')
      .replace(/Œ/g, 'OE')
      .replace(/[^\x20-\x7e\xa0-\xff]/g, ' ');

  const esc = (s: unknown) => clean(s).replace(/([\\()])/g, '\\$1');

  let commands: string[] = [];
  let links: Array<{ url: string; rect: [number, number, number, number] }> = [];
  let y = 0;

  const ink = '0.08 0.11 0.12';
  const muted = '0.29 0.34 0.35';
  const green = '0.02 0.47 0.32';
  const light = '0.91 0.96 0.94';
  const dark = '0.06 0.10 0.10';

  const rect = (x: number, top: number, w: number, h: number, color: string) =>
    commands.push(`${color} rg ${x} ${H - top - h} ${w} ${h} re f`);

  const line = (x: number, top: number, w: number) => rect(x, top, w, 0.65, '0.79 0.84 0.82');

  const t = (s: unknown, x: number, top: number, size = 11, isBold = false, color = ink) =>
    commands.push(`BT /${isBold ? 'F2' : 'F1'} ${size} Tf ${color} rg 1 0 0 1 ${x} ${H - top - size} Tm (${esc(s)}) Tj ET`);

  const wrap = (s: string, max = 87) => {
    const rows: string[] = [];
    let r = '';
    for (const w of clean(s).split(/\s+/)) {
      if (r && r.length + w.length + 1 > max) {
        rows.push(r);
        r = w;
      } else {
        r += (r ? ' ' : '') + w;
      }
    }
    if (r) rows.push(r);
    return rows;
  };

  const para = (s: string, size = 10, color = muted, max = 95) => {
    for (const row of wrap(s, max)) {
      t(row, 38, y, size, false, color);
      y += size + 4;
    }
    y += 7;
  };

  const link = (label: string, url: string, x: number, top: number) => {
    t(label, x, top, 10, true, green);
    links.push({
      url,
      rect: [x, H - top - 14, Math.min(W - 38, x + label.length * 5.7), H - top + 2],
    });
  };

  const start = (title: string, sub: string) => {
    commands = [];
    links = [];
    rect(0, 0, W, 87, dark);
    rect(0, 87, W, 5, '0.15 0.90 0.65');
    t('NUTRIFIT', 38, 22, 24, true, '1 1 1');
    t('COACH', 177, 30, 12, true, '0.15 0.90 0.65');
    t(trCoachPdf('NUTRITION / GENÈVE DEPUIS 2015', locale), 38, 56, 10, true, '0.78 0.84 0.82');
    t(title, 38, 112, 24, true);
    t(sub, 38, 147, 11, false, muted);
    y = 177;
  };

  const finish = () => {
    line(38, 793, 519);
    t(trCoachPdf('NutriFit • 34 rue des Pâquis, Genève', locale), 38, 806, 9, false, muted);
    link('nutrifitness.ch', 'https://nutrifitness.ch/', 382, 806);
    t(String(pages.length + 1), 547, 806, 9, false, muted);
    const stream = commands.join('\n');
    const contents = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const annots = links.map((l) =>
      add(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.join(' ')}] /Border [0 0 0] /A << /S /URI /URI (${esc(l.url)}) >> >>`)
    );
    pages.push(
      add(
        `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${reg} 0 R /F2 ${bold} 0 R >> >> /Contents ${contents} 0 R${
          annots.length ? ` /Annots [${annots.map((i) => `${i} 0 R`).join(' ')}]` : ''
        } >>`
      )
    );
  };

  const n = (v: number) => String(Math.round(v));
  const macrosLine = (m: MacroTotals) => {
    const protLabel = trCoachPdf(' g prot.  |  ', locale);
    const carbLabel = trCoachPdf(' g gluc.  |  ', locale);
    const fatLabel = trCoachPdf(' g lip.', locale);
    return `${n(m.k)} kcal  |  ${n(m.p)}${protLabel}${n(m.c)}${carbLabel}${n(m.f)}${fatLabel}`;
  };

  start(trCoachPdf('Ton guide nutrition', locale), `${model.goal}  /  ${model.diet}`);
  rect(38, y, 519, 76, light);
  t(trCoachPdf('7 JOURNÉES D’IDÉES REPAS', locale), 53, y + 13, 15, true, green);
  t(trCoachPdf('Grammages, calories et macronutriments', locale), 53, y + 40, 12, true);
  y += 92;

  if (model.target) {
    t(`${trCoachPdf('Repère calorique indicatif : environ ', locale)}${n(model.target)} kcal / ${trCoachPdf('jour', locale)}`, 38, y, 13, true);
    y += 26;
  } else {
    para(trCoachPdf('Portions d’exemple non ajustées par le calculateur.', locale));
  }

  para(
    trCoachPdf(
      'Ton guide est gratuit, avec ou sans compléments. Les portions sont des repères pour adultes : adapte-les à tes besoins. Les valeurs peuvent varier selon les produits et leur préparation.',
      locale
    ),
    11,
    ink,
    83
  );
  t(trCoachPdf('Au programme', locale), 38, y, 16, true, green);
  y += 27;

  [
    trCoachPdf('7 journées détaillées de repas', locale),
    trCoachPdf('Liste de courses avec poids et préparation', locale),
    trCoachPdf('Ta sélection facultative de compléments et liens vers la boutique', locale),
  ].forEach((x) => {
    rect(38, y + 3, 9, 9, green);
    t(x, 56, y, 12, true);
    y += 27;
  });

  y += 13;
  t(trCoachPdf('Marco, fondateur de NutriFit', locale), 38, y, 16, true);
  y += 27;
  para(trCoachPdf('Nutrition, compléments et conseils en boutique depuis 2015. 34 rue des Pâquis, 1201 Genève.', locale), 11, ink, 83);
  link(trCoachPdf('Découvrir NutriFitness.ch', locale), 'https://nutrifitness.ch/', 38, y);
  y += 36;
  para(
    trCoachPdf(
      'En cas de grossesse, d’allaitement, de maladie, d’allergie, de trouble alimentaire ou de traitement, demande un avis professionnel avant de modifier ton alimentation ou tes compléments.',
      locale
    ),
    10,
    muted,
    93
  );
  finish();

  for (const day of model.days) {
    start(day.name, `${model.goal}  /  ${model.diet}`);
    rect(38, y, 519, 37, light);
    t(macrosLine(day.total), 50, y + 11, 12, true, green);
    y += 48;
    for (const meal of day.meals) {
      t(meal.name, 38, y, 13, true, green);
      t(`${n(meal.total.k)} kcal`, 475, y, 11, true);
      y += 18;
      rect(38, y, 519, 16, '0.93 0.94 0.94');
      t(trCoachPdf('Aliment / préparation', locale), 42, y + 2, 9, true);
      t(trCoachPdf('Poids', locale), 310, y + 2, 9, true);
      t(trCoachPdf('P (g)', locale), 388, y + 2, 9, true);
      t(trCoachPdf('G (g)', locale), 445, y + 2, 9, true);
      t(trCoachPdf('L (g)', locale), 505, y + 2, 9, true);
      y += 17;
      for (const row of meal.rows) {
        t(row.name, 42, y, 10, true);
        t(row.prep, 42, y + 9, 7, false, muted);
        t(`${row.grams} g`, 310, y, 10);
        t(n(row.p), 395, y, 10);
        t(n(row.c), 452, y, 10);
        t(n(row.f), 512, y, 10);
        y += 17;
        line(38, y - 1, 519);
      }
      t(`${trCoachPdf('Total repas : ', locale)}${macrosLine(meal.total)}`, 42, y, 9, true, muted);
      y += 16;
    }
    finish();
  }

  start(trCoachPdf('Ma liste de courses', locale), trCoachPdf('Quantités indicatives pour les sept journées', locale));
  para(
    trCoachPdf('Poids selon la préparation indiquée, pas nécessairement poids à acheter. Ajuste selon les emballages et le nombre de personnes.', locale),
    10,
    muted,
    95
  );
  for (const row of model.shopping) {
    if (y > 750) {
      finish();
      start(trCoachPdf('Ma liste de courses (suite)', locale), trCoachPdf('Quantités indicatives', locale));
    }
    rect(38, y + 3, 9, 9, '0.88 0.92 0.90');
    t(row.name, 56, y, 10, true);
    t(row.prep, 56, y + 12, 8, false, muted);
    t(`${n(row.grams)} g`, 470, y, 11, true);
    y += 26;
    line(38, y - 1, 519);
  }
  finish();

  start(trCoachPdf('Ma sélection NutriFit', locale), trCoachPdf('Les compléments restent facultatifs', locale));
  if (!model.products.length) {
    para(trCoachPdf('Aucun complément sélectionné. Le guide fonctionne avec l’alimentation seule.', locale));
  }
  for (const p of model.products) {
    if (y > 665) {
      finish();
      start(trCoachPdf('Ma sélection (suite)', locale), trCoachPdf('Compléments facultatifs', locale));
    }
    t(p.name, 38, y, 13, true);
    y += 20;
    if (p.price !== undefined) {
      t(`${trCoachPdf('Prix indicatif: CHF ', locale)}${Number(p.price).toFixed(2)}`, 38, y, 10, true, green);
      y += 17;
    }
    para(p.desc, 10, muted, 88);
    if (p.url) {
      link(trCoachPdf('Voir la fiche, le prix et la disponibilité', locale), p.url, 38, y);
      y += 25;
    } else {
      link(trCoachPdf('Renseignements en boutique', locale), 'https://nutrifitness.ch/contact/', 38, y);
      y += 25;
    }
    line(38, y, 519);
    y += 14;
  }

  if (y > 668) {
    finish();
    start(trCoachPdf('Informations utiles', locale), trCoachPdf('Guide gratuit NutriFit Coach', locale));
  }
  para(
    trCoachPdf(
      'Prix indicatifs, à confirmer sur la boutique (hors livraison). Les valeurs sont estimées à partir de USDA FoodData Central, SR Legacy (avril 2018). Glucides disponibles approximés hors fibres; compléments non inclus dans les totaux. Respecte les informations et précautions indiquées sur les emballages.',
      locale
    ),
    10,
    muted,
    90
  );
  link(trCoachPdf('Source nutritionnelle USDA FoodData Central', locale), 'https://fdc.nal.usda.gov/', 38, y);
  y += 26;
  link(trCoachPdf('Visiter la boutique NutriFitness.ch', locale), 'https://nutrifitness.ch/boutique/', 38, y);
  y += 24;
  link(trCoachPdf('Découvrir l’ebook de Marco (vendu séparément)', locale), 'https://nutrifitness.ch/guide-des-complements-alimentaires/', 38, y);
  finish();

  objects[tree] = `<< /Type /Pages /Kids [${pages.map((i) => `${i} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[catalog] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offset = [0];
  for (let i = 1; i < objects.length; i++) {
    offset[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n${offset
    .slice(1)
    .map((x) => `${String(x).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size ${objects.length} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;

  return Uint8Array.from(pdf, (c) => c.charCodeAt(0));
}
