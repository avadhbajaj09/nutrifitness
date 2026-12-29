import { PDFDocument, PDFName, PDFString, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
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
  isPremium?: boolean;
  customerName?: string;
  budgetLabel?: string;
  preferencesNote?: string;
  coachNote?: string;
}

interface PdfAssetsCache {
  interRegular: Uint8Array;
  interSemiBold: Uint8Array;
  interBold: Uint8Array;
  unboundedBold: Uint8Array;
  logoPng: Uint8Array | null;
  marcoPng: Uint8Array | null;
}

let cachedAssets: PdfAssetsCache | null = null;

async function readAssetBytes(relPath: string): Promise<Uint8Array> {
  if (typeof window === 'undefined') {
    const fs = await import('node:fs');
    const path = await import('node:path');
    return new Uint8Array(fs.readFileSync(path.join(process.cwd(), 'public', 'coach', relPath)));
  }
  const res = await fetch(`/coach/${relPath}`);
  if (!res.ok) throw new Error(`Missing Coach asset: ${relPath}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function tryReadAssetBytes(relPath: string): Promise<Uint8Array | null> {
  try {
    return await readAssetBytes(relPath);
  } catch {
    return null;
  }
}

async function getPdfAssets(): Promise<PdfAssetsCache> {
  if (cachedAssets) return cachedAssets;
  const [interRegular, interSemiBold, interBold, unboundedBold, logoPng, marcoPng] = await Promise.all([
    readAssetBytes('fonts/Inter-Regular.ttf'),
    readAssetBytes('fonts/Inter-SemiBold.ttf'),
    readAssetBytes('fonts/Inter-Bold.ttf'),
    readAssetBytes('fonts/Unbounded-Bold.ttf'),
    tryReadAssetBytes('assets/nutrifit-logo.png'),
    tryReadAssetBytes('assets/marco-sourire-original.png'),
  ]);
  cachedAssets = { interRegular, interSemiBold, interBold, unboundedBold, logoPng, marcoPng };
  return cachedAssets;
}

const WEEKDAY_FULL_MAP: Record<string, Record<CoachLocale, string>> = {
  Lun: { fr: 'Lundi', en: 'Monday', de: 'Montag', it: 'Lunedì' },
  Mon: { fr: 'Lundi', en: 'Monday', de: 'Montag', it: 'Lunedì' },
  Mo: { fr: 'Lundi', en: 'Monday', de: 'Montag', it: 'Lunedì' },
  Mar: { fr: 'Mardi', en: 'Tuesday', de: 'Dienstag', it: 'Martedì' },
  Tue: { fr: 'Mardi', en: 'Tuesday', de: 'Dienstag', it: 'Martedì' },
  Di: { fr: 'Mardi', en: 'Tuesday', de: 'Dienstag', it: 'Martedì' },
  Mer: { fr: 'Mercredi', en: 'Wednesday', de: 'Mittwoch', it: 'Mercoledì' },
  Wed: { fr: 'Mercredi', en: 'Wednesday', de: 'Mittwoch', it: 'Mercoledì' },
  Mi: { fr: 'Mercredi', en: 'Wednesday', de: 'Mittwoch', it: 'Mercoledì' },
  Jeu: { fr: 'Jeudi', en: 'Thursday', de: 'Donnerstag', it: 'Giovedì' },
  Thu: { fr: 'Jeudi', en: 'Thursday', de: 'Donnerstag', it: 'Giovedì' },
  Do: { fr: 'Jeudi', en: 'Thursday', de: 'Donnerstag', it: 'Giovedì' },
  Gio: { fr: 'Jeudi', en: 'Thursday', de: 'Donnerstag', it: 'Giovedì' },
  Ven: { fr: 'Vendredi', en: 'Friday', de: 'Freitag', it: 'Venerdì' },
  Fri: { fr: 'Vendredi', en: 'Friday', de: 'Freitag', it: 'Venerdì' },
  Fr: { fr: 'Vendredi', en: 'Friday', de: 'Freitag', it: 'Venerdì' },
  Sam: { fr: 'Samedi', en: 'Saturday', de: 'Samstag', it: 'Sabato' },
  Sat: { fr: 'Samedi', en: 'Saturday', de: 'Samstag', it: 'Sabato' },
  Sa: { fr: 'Samedi', en: 'Saturday', de: 'Samstag', it: 'Sabato' },
  Sab: { fr: 'Samedi', en: 'Saturday', de: 'Samstag', it: 'Sabato' },
  Dim: { fr: 'Dimanche', en: 'Sunday', de: 'Sonntag', it: 'Domenica' },
  Sun: { fr: 'Dimanche', en: 'Sunday', de: 'Sonntag', it: 'Domenica' },
  So: { fr: 'Dimanche', en: 'Sunday', de: 'Sonntag', it: 'Domenica' },
  Dom: { fr: 'Dimanche', en: 'Sunday', de: 'Sonntag', it: 'Domenica' },
};

function formatDayHeading(rawName: string, locale: CoachLocale): string {
  const trimmed = rawName.trim();
  if (WEEKDAY_FULL_MAP[trimmed]) {
    return WEEKDAY_FULL_MAP[trimmed][locale] || trimmed;
  }
  return trCoachPdf(trimmed, locale);
}

function addUriAnnotation(
  doc: PDFDocument,
  page: PDFPage,
  rectBox: [number, number, number, number],
  url: string
) {
  const annot = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: rectBox,
    Border: [0, 0, 0],
    A: {
      Type: 'Action',
      S: 'URI',
      URI: PDFString.of(url),
    },
  });
  const ref = doc.context.register(annot);
  const annots = page.node.Annots();
  if (annots) {
    annots.push(ref);
  } else {
    page.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
  }
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an A4 publication-grade PDF using NutriFitness brand fonts (Unbounded + Inter),
 * embedded brand imagery, aligned numeric columns, and zero text overlap.
 * Used both client-side for the Free 7-day guide and server-side for Paid 30-day Premium plans.
 */
export async function buildCoachPdfDocument(
  model: CoachPdfModel,
  locale: CoachLocale
): Promise<Uint8Array> {
  const W = 595.28;
  const H = 841.89;
  const ML = 36;
  const CW = W - ML * 2; // 523.28

  const assets = await getPdfAssets();
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  doc.setTitle(
    model.isPremium
      ? `NutriFit Coach Premium — ${trCoachPdf('Guide Premium 30 jours', locale)}`
      : `NutriFit Coach — ${trCoachPdf('Ton guide nutrition', locale)}`
  );
  doc.setAuthor('NutriFitness.ch — Genève');
  doc.setCreator('NutriFit Coach');

  const fReg = await doc.embedFont(assets.interRegular);
  const fSemi = await doc.embedFont(assets.interSemiBold);
  const fBold = await doc.embedFont(assets.interBold);
  const fDisplay = await doc.embedFont(assets.unboundedBold);

  let logoImg: PDFImage | null = null;
  let marcoImg: PDFImage | null = null;
  if (assets.logoPng) {
    try {
      logoImg = await doc.embedPng(assets.logoPng);
    } catch {
      logoImg = null;
    }
  }
  if (assets.marcoPng) {
    try {
      marcoImg = await doc.embedPng(assets.marcoPng);
    } catch {
      marcoImg = null;
    }
  }

  const C = {
    darkBg: rgb(11 / 255, 17 / 255, 18 / 255),
    darkHero: rgb(15 / 255, 29 / 255, 26 / 255),
    emerald: rgb(39 / 255, 229 / 255, 167 / 255),
    emeraldDark: rgb(11 / 255, 110 / 255, 79 / 255),
    mintSoft: rgb(238 / 255, 247 / 255, 244 / 255),
    mintHeader: rgb(230 / 255, 242 / 255, 238 / 255),
    zebra: rgb(247 / 255, 250 / 255, 249 / 255),
    cardBg: rgb(252 / 255, 253 / 255, 253 / 255),
    border: rgb(214 / 255, 225 / 255, 221 / 255),
    ink: rgb(17 / 255, 24 / 255, 25 / 255),
    muted: rgb(86 / 255, 99 / 255, 96 / 255),
    white: rgb(1, 1, 1),
    sky: rgb(2 / 255, 132 / 255, 199 / 255),
    amber: rgb(217 / 255, 119 / 255, 6 / 255),
    warnBg: rgb(255 / 255, 249 / 255, 238 / 255),
    warnBorder: rgb(245 / 255, 210 / 255, 150 / 255),
  };

  const toY = (fromTop: number) => H - fromTop;

  const drawBox = (
    page: PDFPage,
    x: number,
    top: number,
    w: number,
    h: number,
    fill: ReturnType<typeof rgb>,
    border?: ReturnType<typeof rgb>,
    borderWidth = 0.75
  ) => {
    page.drawRectangle({
      x,
      y: H - top - h,
      width: w,
      height: h,
      color: fill,
      borderColor: border,
      borderWidth: border ? borderWidth : 0,
    });
  };

  const drawLine = (page: PDFPage, x: number, top: number, w: number, color = C.border, thickness = 0.6) => {
    page.drawLine({
      start: { x, y: toY(top) },
      end: { x: x + w, y: toY(top) },
      thickness,
      color,
    });
  };

  const drawText = (
    page: PDFPage,
    text: string,
    x: number,
    topBaseline: number,
    font: PDFFont,
    size: number,
    color = C.ink
  ) => {
    page.drawText(String(text), { x, y: toY(topBaseline), font, size, color });
  };

  const drawRightText = (
    page: PDFPage,
    text: string,
    rightX: number,
    topBaseline: number,
    font: PDFFont,
    size: number,
    color = C.ink
  ) => {
    const str = String(text);
    const w = font.widthOfTextAtSize(str, size);
    page.drawText(str, { x: rightX - w, y: toY(topBaseline), font, size, color });
  };

  const drawLinkText = (
    page: PDFPage,
    label: string,
    url: string,
    x: number,
    topBaseline: number,
    font: PDFFont,
    size: number,
    color = C.emeraldDark
  ) => {
    drawText(page, label, x, topBaseline, font, size, color);
    const w = font.widthOfTextAtSize(label, size);
    const base = toY(topBaseline);
    addUriAnnotation(doc, page, [x - 2, base - 4, Math.min(W - ML, x + w + 2), base + size + 2], url);
  };

  const createdPages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const badgeText = model.isPremium
    ? trCoachPdf('Guide Premium 30 jours', locale).toUpperCase()
    : `${model.days.length} ${model.days.length > 1 ? trCoachPdf('Jour', locale).toUpperCase() + 'S' : ''}`;

  const startPage = (heading: string, subheading: string, rightPill?: string) => {
    page = doc.addPage([W, H]);
    createdPages.push(page);

    // Top Header Band
    drawBox(page, 0, 0, W, 68, C.darkBg);
    drawBox(page, 0, 68, W, 3, C.emerald);

    let brandX = ML;
    if (logoImg) {
      const dims = logoImg.scaleToFit(96, 22);
      page.drawImage(logoImg, {
        x: ML,
        y: H - 15 - dims.height,
        width: dims.width,
        height: dims.height,
      });
      brandX = ML + dims.width + 10;
    } else {
      drawText(page, 'NUTRIFIT', ML, 34, fDisplay, 17, C.white);
      brandX = ML + fDisplay.widthOfTextAtSize('NUTRIFIT', 17) + 10;
    }

    // Sleek COACH badge right next to logo
    const coachTag = 'COACH';
    const tagW = fBold.widthOfTextAtSize(coachTag, 9) + 14;
    drawBox(page, brandX, 17, tagW, 18, rgb(18 / 255, 58 / 255, 45 / 255), C.emerald, 0.8);
    drawText(page, coachTag, brandX + 7, 29.5, fBold, 9, C.emerald);

    // Subtitle under header logo
    drawText(
      page,
      trCoachPdf('NUTRITION / GENÈVE DEPUIS 2015', locale),
      ML,
      54,
      fSemi,
      8.5,
      rgb(175 / 255, 198 / 255, 190 / 255)
    );

    // Right header pill
    const pillLabel = (rightPill || badgeText).trim();
    const pillW = Math.min(200, fSemi.widthOfTextAtSize(pillLabel, 8.5) + 18);
    drawBox(page, W - ML - pillW, 22, pillW, 22, rgb(22 / 255, 42 / 255, 36 / 255), rgb(55 / 255, 118 / 255, 96 / 255), 0.75);
    drawRightText(page, pillLabel, W - ML - 9, 36, fSemi, 8.5, C.emerald);

    // Page Heading
    drawText(page, heading, ML, 96, fDisplay, 17, C.ink);
    drawText(page, subheading, ML, 113, fSemi, 9.2, C.muted);
    y = 128;
  };

  const formatNum = (v: number) => String(Math.round(v));
  const macrosLine = (m: MacroTotals) => {
    const pLbl = trCoachPdf('Protéines', locale);
    const cLbl = trCoachPdf('Glucides', locale);
    const fLbl = trCoachPdf('Lipides', locale);
    return `${formatNum(m.k)} kcal  •  ${formatNum(m.p)} g ${pLbl}  •  ${formatNum(m.c)} g ${cLbl}  •  ${formatNum(m.f)} g ${fLbl}`;
  };

  // ==================== PAGE 1: COVER ====================
  const coverSub = `${model.goal}  •  ${model.diet}${model.customerName ? `  •  ${model.customerName}` : ''}`;
  startPage(
    model.isPremium ? trCoachPdf('Guide Premium 30 jours', locale) : trCoachPdf('Ton guide nutrition', locale),
    coverSub,
    model.isPremium ? 'PREMIUM 30D' : 'FREE 7D GUIDE'
  );

  // Dark Hero Block
  drawBox(page, ML, y, CW, 88, C.darkHero, rgb(39 / 255, 118 / 255, 92 / 255), 1);
  drawBox(page, ML, y, 4, 88, C.emerald);
  drawText(
    page,
    model.isPremium ? trCoachPdf('30 JOURNÉES D’IDÉES REPAS', locale) : trCoachPdf('7 JOURNÉES D’IDÉES REPAS', locale),
    ML + 18,
    y + 26,
    fDisplay,
    13.5,
    C.emerald
  );
  drawText(
    page,
    trCoachPdf('Grammages, calories et macronutriments', locale),
    ML + 18,
    y + 47,
    fSemi,
    10.5,
    C.white
  );
  const heroTargetText = model.target
    ? `${trCoachPdf('Repère calorique indicatif : environ ', locale)}${formatNum(model.target)} kcal / ${trCoachPdf('jour', locale)}`
    : trCoachPdf('Portions d’exemple non ajustées par le calculateur.', locale);
  drawText(page, heroTargetText, ML + 18, y + 69, fSemi, 10, rgb(184 / 255, 224 / 255, 210 / 255));
  y += 104;

  // Three Feature KPI Cards (strictly localized per language, zero mid-word slicing)
  const kpiW = (CW - 20) / 3;
  const durationTop = model.isPremium
    ? { fr: '30 JOURS', en: '30 DAYS', de: '30 TAGE', it: '30 GIORNI' }[locale]
    : { fr: '7 JOURS', en: '7 DAYS', de: '7 TAGE', it: '7 GIORNI' }[locale];
  const durationSub = {
    fr: 'Menus, macros et courses',
    en: 'Meals, macros & shopping',
    de: 'Menüs, Makros & Einkauf',
    it: 'Pasti, macro e spesa',
  }[locale];
  const usdaSub = {
    fr: 'Base nutritionnelle vérifiée',
    en: 'Verified nutrition database',
    de: 'Geprüfte Nährwertdatenbank',
    it: 'Banca dati nutrizionale',
  }[locale];
  const regionTop = {
    fr: 'GENÈVE & SUISSE',
    en: 'GENEVA & SWITZERLAND',
    de: 'GENF & SCHWEIZ',
    it: 'GINEVRA & SVIZZERA',
  }[locale];

  const kpis = [
    { top: durationTop, sub: durationSub },
    { top: 'USDA SR LEGACY', sub: usdaSub },
    {
      top: model.budgetLabel ? model.budgetLabel.toUpperCase() : regionTop,
      sub: model.customerName ? `${trCoachPdf('Généré pour', locale)}: ${model.customerName}` : 'NutriFitness.ch',
    },
  ];
  kpis.forEach((k, i) => {
    const kx = ML + i * (kpiW + 10);
    drawBox(page, kx, y, kpiW, 48, C.mintSoft, C.border);
    drawText(page, k.top, kx + 10, y + 19, fBold, 9.5, C.emeraldDark);
    const subLines = wrapText(k.sub, fReg, 8, kpiW - 20).slice(0, 1);
    if (subLines[0]) drawText(page, subLines[0], kx + 10, y + 35, fReg, 8, C.muted);
  });
  y += 64;

  // Educational Intro Paragraph
  const introText = model.isPremium
    ? trCoachPdf(
        'Aperçu du guide Premium 30 jours. Des idées de repas adaptées aux préférences, sans suivi médical. Aucun paiement n’est demandé pour ce test.',
        locale
      ).replace(/Aucun paiement.*$/i, '')
    : trCoachPdf(
        'Ton guide est gratuit, avec ou sans compléments. Les portions sont des repères pour adultes : adapte-les à tes besoins. Les valeurs peuvent varier selon les produits et leur préparation.',
        locale
      );
  for (const row of wrapText(introText, fReg, 10, CW)) {
    drawText(page, row, ML, y, fReg, 10, C.ink);
    y += 15;
  }
  if (model.preferencesNote) {
    y += 4;
    for (const row of wrapText(model.preferencesNote, fSemi, 9.5, CW)) {
      drawText(page, row, ML, y, fSemi, 9.5, C.emeraldDark);
      y += 14;
    }
  }
  y += 12;

  // Included Checklist Card
  const bulletItems = [
    model.isPremium ? trCoachPdf('30 journées détaillées de repas', locale) : trCoachPdf('7 journées détaillées de repas', locale),
    trCoachPdf('Liste de courses avec poids et préparation', locale),
    trCoachPdf('Ta sélection facultative de compléments et liens vers la boutique', locale),
  ];
  const cardH = 38 + bulletItems.length * 24;
  drawBox(page, ML, y, CW, cardH, C.cardBg, C.border);
  drawText(page, trCoachPdf('Au programme', locale), ML + 16, y + 22, fDisplay, 11.5, C.emeraldDark);
  let by = y + 44;
  for (const item of bulletItems) {
    drawBox(page, ML + 16, by - 9, 10, 10, C.emerald, C.emeraldDark, 0.6);
    drawText(page, item, ML + 34, by, fSemi, 10, C.ink);
    by += 24;
  }
  y += cardH + 16;

  // Optional Coach Note (Individual Coaching)
  if (model.coachNote) {
    const noteLines = wrapText(model.coachNote, fReg, 9.5, CW - 32).slice(0, 4);
    const nH = 30 + noteLines.length * 14;
    drawBox(page, ML, y, CW, nH, C.mintSoft, C.emeraldDark, 0.8);
    drawText(page, 'Note du coach — Marco', ML + 16, y + 18, fBold, 9.5, C.emeraldDark);
    let ny = y + 34;
    for (const row of noteLines) {
      drawText(page, row, ML + 16, ny, fReg, 9.5, C.ink);
      ny += 14;
    }
    y += nH + 14;
  }

  // Founder Card with Marco Photo
  const marcoCardH = 104;
  drawBox(page, ML, y, CW, marcoCardH, C.mintSoft, C.border);
  let marcoTextX = ML + 16;
  if (marcoImg) {
    const mDims = marcoImg.scaleToFit(74, 84);
    drawBox(page, ML + 12, y + 10, 74, 84, C.darkBg, C.emeraldDark, 0.8);
    page.drawImage(marcoImg, {
      x: ML + 12 + (74 - mDims.width) / 2,
      y: H - (y + 10 + 84) + (84 - mDims.height) / 2,
      width: mDims.width,
      height: mDims.height,
    });
    marcoTextX = ML + 100;
  }
  drawText(page, trCoachPdf('Marco, fondateur de NutriFit', locale), marcoTextX, y + 24, fBold, 11, C.ink);
  let my = y + 42;
  for (const row of wrapText(
    trCoachPdf('Nutrition, compléments et conseils en boutique depuis 2015. 34 rue des Pâquis, 1201 Genève.', locale),
    fReg,
    9.5,
    ML + CW - marcoTextX - 16
  )) {
    drawText(page, row, marcoTextX, my, fReg, 9.5, C.muted);
    my += 14;
  }
  drawLinkText(page, `${trCoachPdf('Découvrir NutriFitness.ch', locale)} ->`, 'https://nutrifitness.ch/', marcoTextX, y + 84, fBold, 9.5, C.emeraldDark);
  y += marcoCardH + 16;

  // Health & Safety Warning Box anchored near bottom
  const warnText = trCoachPdf(
    'En cas de grossesse, d’allaitement, de maladie, d’allergie, de trouble alimentaire ou de traitement, demande un avis professionnel avant de modifier ton alimentation ou tes compléments.',
    locale
  );
  const warnLines = wrapText(warnText, fReg, 8.8, CW - 28);
  const warnH = 18 + warnLines.length * 13;
  drawBox(page, ML, Math.min(y, 780 - warnH), CW, warnH, C.warnBg, C.warnBorder, 0.8);
  let wy = Math.min(y, 780 - warnH) + 16;
  for (const row of warnLines) {
    drawText(page, row, ML + 14, wy, fReg, 8.8, rgb(115 / 255, 72 / 255, 16 / 255));
    wy += 13;
  }

  // ==================== DAILY MEAL PAGES ====================
  const colRight = {
    weight: ML + 356,
    p: ML + 416,
    c: ML + 470,
    f: ML + CW - 10,
  };

  for (let dIdx = 0; dIdx < model.days.length; dIdx++) {
    const day = model.days[dIdx];
    const dayHeading = formatDayHeading(day.name, locale);
    const dayPill = `${trCoachPdf('Jour', locale).toUpperCase()} ${dIdx + 1} / ${model.days.length}`;
    startPage(dayHeading, `${model.goal}  •  ${model.diet}`, dayPill);

    // Macro Summary Banner Card
    drawBox(page, ML, y, CW, 36, C.mintSoft, C.border);
    drawBox(page, ML + 8, y + 6, 92, 24, C.darkBg);
    const kcalStr = `${formatNum(day.total.k)} kcal`;
    const kw = fBold.widthOfTextAtSize(kcalStr, 10);
    drawText(page, kcalStr, ML + 8 + (92 - kw) / 2, y + 21.5, fBold, 10, C.emerald);

    const macroSummary = macrosLine(day.total).replace(/^[^•]+•\s*/, '');
    drawText(page, macroSummary, ML + 114, y + 16, fSemi, 9.2, C.emeraldDark);

    // Visual Macro Ratio Bar (Protein / Carbs / Fat calories)
    const pCal = Math.max(0, day.total.p * 4);
    const cCal = Math.max(0, day.total.c * 4);
    const fCal = Math.max(0, day.total.f * 9);
    const totCal = Math.max(1, pCal + cCal + fCal);
    const barW = CW - 126;
    const wP = (pCal / totCal) * barW;
    const wC = (cCal / totCal) * barW;
    const wF = Math.max(0, barW - wP - wC);
    drawBox(page, ML + 114, y + 24.5, wP, 4, C.emeraldDark);
    drawBox(page, ML + 114 + wP, y + 24.5, wC, 4, C.sky);
    drawBox(page, ML + 114 + wP + wC, y + 24.5, wF, 4, C.amber);
    y += 43;

    for (const meal of day.meals) {
      const mealHeightEstimate = 19 + 15 + meal.rows.length * 22 + 15 + 6;
      if (y + mealHeightEstimate > 786) {
        startPage(`${dayHeading} (...)`, `${model.goal}  •  ${model.diet}`, dayPill);
      }

      const cardStart = y;
      // Meal Card Header
      drawBox(page, ML, y, CW, 19, C.darkHero);
      drawText(page, meal.name, ML + 10, y + 13, fBold, 9.5, C.white);
      drawRightText(page, `${formatNum(meal.total.k)} kcal`, ML + CW - 10, y + 13, fBold, 9, C.emerald);
      y += 19;

      // Table Columns Bar
      drawBox(page, ML, y, CW, 15, C.mintHeader);
      drawText(page, trCoachPdf('Aliment / préparation', locale), ML + 10, y + 10.5, fSemi, 7.8, C.muted);
      drawRightText(page, trCoachPdf('Poids', locale), colRight.weight, y + 10.5, fSemi, 7.8, C.muted);
      drawRightText(page, trCoachPdf('P (g)', locale), colRight.p, y + 10.5, fSemi, 7.8, C.muted);
      drawRightText(page, trCoachPdf('G (g)', locale), colRight.c, y + 10.5, fSemi, 7.8, C.muted);
      drawRightText(page, trCoachPdf('L (g)', locale), colRight.f, y + 10.5, fSemi, 7.8, C.muted);
      y += 15;

      // Meal Food Rows (22pt tall -> clear spacing with 0 overlap, all 4 meals fit cleanly per page)
      meal.rows.forEach((row, rIdx) => {
        const bg = rIdx % 2 === 1 ? C.zebra : C.white;
        drawBox(page, ML, y, CW, 22, bg);
        drawText(page, row.name, ML + 10, y + 9.2, fSemi, 8.8, C.ink);
        drawText(page, row.prep, ML + 10, y + 18, fReg, 7.2, C.muted);

        drawRightText(page, `${row.grams} g`, colRight.weight, y + 13.5, fSemi, 8.8, C.ink);
        drawRightText(page, formatNum(row.p), colRight.p, y + 13.5, fReg, 8.8, C.ink);
        drawRightText(page, formatNum(row.c), colRight.c, y + 13.5, fReg, 8.8, C.ink);
        drawRightText(page, formatNum(row.f), colRight.f, y + 13.5, fReg, 8.8, C.ink);

        y += 22;
        drawLine(page, ML, y, CW, C.border, 0.45);
      });

      // Meal Footer Total Row
      drawBox(page, ML, y, CW, 15, C.mintSoft);
      drawText(page, `${trCoachPdf('Total repas : ', locale)}${macrosLine(meal.total)}`, ML + 10, y + 10.5, fSemi, 7.8, C.emeraldDark);
      y += 15;

      // Outer Card Border
      page.drawRectangle({
        x: ML,
        y: H - y,
        width: CW,
        height: y - cardStart,
        borderColor: C.border,
        borderWidth: 0.75,
      });

      y += 6;
    }
  }

  // ==================== SHOPPING LIST PAGES ====================
  startPage(
    trCoachPdf('Ma liste de courses', locale),
    model.isPremium
      ? trCoachPdf('Quantités indicatives pour les 30 journées', locale)
      : trCoachPdf('Quantités indicatives pour les sept journées', locale)
  );

  const shopNotice = trCoachPdf(
    'Poids selon la préparation indiquée, pas nécessairement poids à acheter. Ajuste selon les emballages et le nombre de personnes.',
    locale
  );
  const shopLines = wrapText(shopNotice, fReg, 9, CW - 24);
  drawBox(page, ML, y, CW, 14 + shopLines.length * 13, C.mintSoft, C.border);
  let sy = y + 14;
  for (const row of shopLines) {
    drawText(page, row, ML + 12, sy, fReg, 9, C.muted);
    sy += 13;
  }
  y += 22 + shopLines.length * 13;

  model.shopping.forEach((item, sIdx) => {
    if (y > 748) {
      startPage(trCoachPdf('Ma liste de courses (suite)', locale), trCoachPdf('Quantités indicatives', locale));
    }
    drawBox(page, ML, y, CW, 27, sIdx % 2 === 1 ? C.zebra : C.white);
    // Crisp checkbox square
    drawBox(page, ML + 10, y + 8, 11, 11, C.mintSoft, C.emeraldDark, 0.9);
    drawText(page, item.name, ML + 30, y + 11.5, fSemi, 9.5, C.ink);
    drawText(page, item.prep, ML + 30, y + 21.5, fReg, 7.5, C.muted);
    drawRightText(page, `${formatNum(item.grams)} g`, ML + CW - 12, y + 16, fBold, 10, C.emeraldDark);
    y += 27;
    drawLine(page, ML, y, CW, C.border, 0.5);
  });

  // ==================== SELECTION & SOURCES PAGE ====================
  startPage(trCoachPdf('Ma sélection NutriFit', locale), trCoachPdf('Les compléments restent facultatifs', locale));
  if (!model.products.length) {
    drawBox(page, ML, y, CW, 38, C.mintSoft, C.border);
    drawText(
      page,
      trCoachPdf('Aucun complément sélectionné. Le guide fonctionne avec l’alimentation seule.', locale),
      ML + 14,
      y + 23,
      fSemi,
      9.5,
      C.ink
    );
    y += 52;
  } else {
    for (const p of model.products) {
      const descLines = wrapText(p.desc, fReg, 9, CW - 28).slice(0, 3);
      const boxH = 56 + descLines.length * 13;
      if (y + boxH > 750) {
        startPage(trCoachPdf('Ma sélection (suite)', locale), trCoachPdf('Compléments facultatifs', locale));
      }
      drawBox(page, ML, y, CW, boxH, C.cardBg, C.border);
      drawText(page, p.name, ML + 14, y + 20, fBold, 11, C.ink);
      if (p.price !== undefined) {
        drawRightText(page, `CHF ${Number(p.price).toFixed(2)}`, ML + CW - 14, y + 20, fBold, 10.5, C.emeraldDark);
      }
      let py = y + 36;
      for (const row of descLines) {
        drawText(page, row, ML + 14, py, fReg, 9, C.muted);
        py += 13;
      }
      if (p.url) {
        drawLinkText(page, `${trCoachPdf('Voir la fiche, le prix et la disponibilité', locale)} ->`, p.url, ML + 14, y + boxH - 12, fBold, 9, C.emeraldDark);
      } else {
        drawLinkText(page, `${trCoachPdf('Renseignements en boutique', locale)} ->`, 'https://nutrifitness.ch/contact/', ML + 14, y + boxH - 12, fBold, 9, C.emeraldDark);
      }
      y += boxH + 10;
    }
  }

  if (y > 620) {
    startPage(trCoachPdf('Informations utiles', locale), trCoachPdf('Guide gratuit NutriFit Coach', locale));
  }

  const legalText = trCoachPdf(
    'Prix indicatifs, à confirmer sur la boutique (hors livraison). Les valeurs sont estimées à partir de USDA FoodData Central, SR Legacy (avril 2018). Glucides disponibles approximés hors fibres; compléments non inclus dans les totaux. Respecte les informations et précautions indiquées sur les emballages.',
    locale
  );
  const legalLines = wrapText(legalText, fReg, 9, CW - 28);
  const legalH = 26 + legalLines.length * 13 + 74;
  drawBox(page, ML, y + 8, CW, legalH, C.mintSoft, C.border);
  let ly = y + 26;
  for (const row of legalLines) {
    drawText(page, row, ML + 14, ly, fReg, 9, C.muted);
    ly += 13;
  }
  ly += 8;
  drawLinkText(page, `${trCoachPdf('Source nutritionnelle USDA FoodData Central', locale)} ->`, 'https://fdc.nal.usda.gov/', ML + 14, ly, fBold, 9, C.emeraldDark);
  ly += 20;
  drawLinkText(page, `${trCoachPdf('Visiter la boutique NutriFitness.ch', locale)} ->`, 'https://nutrifitness.ch/boutique/', ML + 14, ly, fBold, 9, C.emeraldDark);
  ly += 20;
  drawLinkText(page, `${trCoachPdf('Découvrir l’ebook de Marco (vendu séparément)', locale)} ->`, 'https://nutrifitness.ch/guide-des-complements-alimentaires/', ML + 14, ly, fBold, 9, C.emeraldDark);

  // ==================== STAMP ALIGNED FOOTERS ON ALL PAGES ====================
  const totalPages = createdPages.length;
  createdPages.forEach((p, idx) => {
    drawLine(p, ML, 796, CW, C.border, 0.7);
    drawText(p, trCoachPdf('NutriFit • 34 rue des Pâquis, Genève', locale), ML, 814, fReg, 8.5, C.muted);
    const urlLabel = 'nutrifitness.ch';
    const uw = fBold.widthOfTextAtSize(urlLabel, 8.5);
    drawLinkText(p, urlLabel, 'https://nutrifitness.ch/', (W - uw) / 2, 814, fBold, 8.5, C.emeraldDark);
    drawRightText(p, `${idx + 1} / ${totalPages}`, W - ML, 814, fSemi, 8.5, C.muted);
  });

  return doc.save();
}

/**
 * Generates the free 7-day A4 multi-page PDF locally in the browser.
 */
export async function buildFreeCoachPdf(model: CoachPdfModel, locale: CoachLocale): Promise<Uint8Array> {
  return buildCoachPdfDocument({ ...model, isPremium: false }, locale);
}

/**
 * Server-side 30-day PDF builder for authenticated paid entitlements.
 */
export async function buildPremiumCoachPdf(model: CoachPdfModel, locale: CoachLocale): Promise<Uint8Array> {
  return buildCoachPdfDocument({ ...model, isPremium: true }, locale);
}
