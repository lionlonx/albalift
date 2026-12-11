// Generación de PDF/QR para la app real, adaptada de lib/demo/files.ts
// (misma fuente y estilo) pero sin la etiqueta "DEMOSTRACIÓN".
export function download(data: BlobPart, name: string, type: string) {
  const blob = new Blob([data], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function pdf(title: string, lines: string[], name: string, qr?: string) {
  const [{ PDFDocument, rgb }, { default: fontkit }] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontBytes = await fetch(new URL("fonts/DejaVuSans.ttf", document.baseURI)).then(
    (r) => {
      if (!r.ok) throw Error("No se pudo cargar la fuente PDF.");
      return r.arrayBuffer();
    },
  );
  const font = await doc.embedFont(fontBytes, { subset: true });
  let page = doc.addPage([595, 842]);
  let y = 782;
  const newPage = () => {
    page = doc.addPage([595, 842]);
    y = 782;
  };
  const draw = (text: string, size = 10) => {
    const words = Array.from(text)
      .filter((c) => c.charCodeAt(0) >= 32 || c === "\n")
      .join("")
      .split(/\s+/);
    let line = "";
    for (const word of words) {
      const pieces = word.length > 70 ? (word.match(/.{1,70}/g) ?? [word]) : [word];
      for (const piece of pieces) {
        if (font.widthOfTextAtSize(line + " " + piece, size) > 499 && line) {
          if (y < 60) newPage();
          page.drawText(line, { x: 48, y, size, font, color: rgb(0.1, 0.2, 0.23) });
          y -= 17;
          line = piece;
        } else line += (line ? " " : "") + piece;
      }
    }
    if (y < 60) newPage();
    page.drawText(line, { x: 48, y, size, font, color: rgb(0.1, 0.2, 0.23) });
    y -= size + 12;
  };
  draw("AlbaLift", 24);
  draw(title, 16);
  draw("CUENTA REAL · " + new Date().toLocaleString("es-CO"), 9);
  y -= 8;
  for (const line of lines) draw(line);
  if (qr) {
    if (y < 220) newPage();
    const img = await doc.embedPng(qr);
    page.drawImage(img, { x: 48, y: y - 150, width: 150, height: 150 });
  }
  for (const [i, p] of doc.getPages().entries())
    p.drawText(
      `Programa realizado por AlbaVision · 3142832950 | ${i + 1}/${doc.getPageCount()}`,
      { x: 48, y: 30, size: 8, font },
    );
  download(new Uint8Array(await doc.save()).buffer, name, "application/pdf");
}
const NAVY = { r: 0x12 / 255, g: 0x34 / 255, b: 0x3e / 255 };
const LIME = { r: 0xc2 / 255, g: 0xf3 / 255, b: 0x8c / 255 };
const INK = { r: 0.098, g: 0.208, b: 0.243 };
const MUTED = { r: 0.357, g: 0.44, b: 0.463 };
const ROW_ALT = { r: 0.957, g: 0.965, b: 0.961 };
const LINE = { r: 0.875, g: 0.902, b: 0.89 };
type Row = { label: string; value: string; span?: boolean };
// Ficha técnica de un equipo con el mismo look de marca que la app: barra
// navy con logo, foto (si hay), y una tabla de especificaciones.
export async function equipmentTechnicalSheet(opts: {
  code: string;
  title: string;
  badges: string[];
  photoUrl: string | null;
  rows: Row[];
  fileName: string;
}) {
  const bytes = await buildEquipmentTechnicalSheet(opts);
  download(bytes.buffer as ArrayBuffer, opts.fileName, "application/pdf");
}
export async function buildEquipmentTechnicalSheet(opts: {
  code: string;
  title: string;
  badges: string[];
  photoUrl: string | null;
  rows: Row[];
}) {
  const [{ PDFDocument, rgb }, { default: fontkit }] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontBytes = await fetch(new URL("fonts/DejaVuSans.ttf", document.baseURI)).then(
    (r) => {
      if (!r.ok) throw Error("No se pudo cargar la fuente PDF.");
      return r.arrayBuffer();
    },
  );
  const font = await doc.embedFont(fontBytes, { subset: true });
  const c = (t: { r: number; g: number; b: number }) => rgb(t.r, t.g, t.b);
  const W = 595;
  const H = 842;
  const marginX = 44;
  const colDivider = marginX + 170;
  const rowH = 22;
  let photo: Awaited<ReturnType<typeof doc.embedJpg>> | null = null;
  if (opts.photoUrl) {
    try {
      const res = await fetch(opts.photoUrl);
      if (res.ok) {
        // Se reconvierte a JPEG (máx. 900 px) para admitir PNG/WEBP y fotos grandes del celular.
        const bitmap = await createImageBitmap(await res.blob());
        const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
          if (jpeg) photo = await doc.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));
        }
      }
    } catch {
      photo = null;
    }
  }
  let page = doc.addPage([W, H]);
  let y = H;
  let firstPage = true;
  function header() {
    page.drawRectangle({ x: 0, y: H - 92, width: W, height: 92, color: c(NAVY) });
    page.drawRectangle({ x: 0, y: H - 96, width: W, height: 4, color: c(LIME) });
    page.drawText("Alba", { x: marginX, y: H - 46, size: 24, font, color: rgb(1, 1, 1) });
    page.drawText("Lift", {
      x: marginX + font.widthOfTextAtSize("Alba", 24),
      y: H - 46,
      size: 24,
      font,
      color: c(LIME),
    });
    page.drawText("GESTIÓN DE MONTACARGAS", {
      x: marginX,
      y: H - 64,
      size: 8,
      font,
      color: rgb(0.68, 0.78, 0.78),
    });
    const label = "FICHA TÉCNICA · " + opts.code;
    page.drawText(label, {
      x: W - marginX - font.widthOfTextAtSize(label, 12),
      y: H - 52,
      size: 12,
      font,
      color: c(LIME),
    });
    y = H - 92 - 26;
  }
  function footer() {
    const text = `Programa realizado por AlbaVision · 3142832950 | ${new Date().toLocaleDateString("es-CO")} | ${doc.getPageCount()}`;
    page.drawText(text, { x: marginX, y: 28, size: 8, font, color: c(MUTED) });
  }
  function newPage() {
    footer();
    page = doc.addPage([W, H]);
    firstPage = false;
    header();
  }
  header();
  if (firstPage) {
    page.drawText(opts.title, { x: marginX, y, size: 17, font, color: c(NAVY) });
    y -= 22;
    let bx = marginX;
    for (const b of opts.badges) {
      const w = font.widthOfTextAtSize(b, 9) + 16;
      page.drawRectangle({
        x: bx,
        y: y - 4,
        width: w,
        height: 18,
        color: c(ROW_ALT),
        borderColor: c(LINE),
        borderWidth: 1,
      });
      page.drawText(b, { x: bx + 8, y: y, size: 9, font, color: c(NAVY) });
      bx += w + 8;
    }
    let block = 40;
    if (photo) {
      const box = 118;
      const ratio = Math.min(box / photo.width, box / photo.height);
      const w = photo.width * ratio;
      const h = photo.height * ratio;
      page.drawRectangle({ x: W - marginX - box, y: y - box + 14, width: box, height: box, color: c(ROW_ALT), borderColor: c(LINE), borderWidth: 1 });
      page.drawImage(photo, { x: W - marginX - box + (box - w) / 2, y: y - box + 14 + (box - h) / 2, width: w, height: h });
      block = box;
    }
    y -= block;
  }
  const tableTop = y;
  let rowIndex = 0;
  for (const row of opts.rows) {
    if (y < 90) newPage();
    const bg = rowIndex % 2 === 0 ? null : ROW_ALT;
    if (bg)
      page.drawRectangle({
        x: marginX,
        y: y - rowH + 6,
        width: W - marginX * 2,
        height: rowH,
        color: c(bg),
      });
    page.drawText(row.label, { x: marginX + 10, y: y - 8, size: 9, font, color: c(MUTED) });
    const valueX = row.span ? marginX + 10 : colDivider + 10;
    const valueText = wrapText(row.value, font, 10, row.span ? W - marginX * 2 - 20 : W - colDivider - marginX - 20);
    if (!row.span)
      page.drawText(valueText[0] ?? "", { x: valueX, y: y - 8, size: 10, font, color: c(INK) });
    else {
      let vy = y - 8 - 12;
      for (const line of valueText) {
        if (vy < 90) {
          newPage();
          vy = y - 8;
        }
        page.drawText(line, { x: marginX + 10, y: vy, size: 10, font, color: c(INK) });
        vy -= 13;
      }
      y = vy + 13 + rowH - 8;
    }
    y -= rowH;
    rowIndex++;
  }
  page.drawRectangle({
    x: marginX,
    y: y + rowH - 8,
    width: W - marginX * 2,
    height: tableTop - y - rowH + 14,
    borderColor: c(LINE),
    borderWidth: 1,
  });
  page.drawLine({
    start: { x: colDivider, y: tableTop + 6 },
    end: { x: colDivider, y: y + rowH - 6 },
    thickness: 1,
    color: c(LINE),
  });
  footer();
  return new Uint8Array(await doc.save());
}
function wrapText(text: string, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (font.widthOfTextAtSize(line + " " + w, size) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line += (line ? " " : "") + w;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}
export async function qrData(id: string) {
  const QR = await import("qrcode");
  const url = new URL("/fleet", window.location.origin);
  url.searchParams.set("open", id);
  return QR.toDataURL(url.href, { width: 384, margin: 2, errorCorrectionLevel: "M" });
}
export function parseCsv(text: string): string[][] {
  const delimiter = text.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === delimiter && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw Error("CSV con comillas sin cerrar.");
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
// Lee CSV o XLSX (una hoja, sin fórmulas, macros ni vínculos externos).
export async function readImport(file: File): Promise<{ headers: string[]; rows: string[][] }> {
  if (file.size > 5 * 1024 * 1024) throw Error("El archivo supera 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let rows: string[][];
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv")) {
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("windows-1252").decode(bytes);
    }
    rows = parseCsv(text.replace(/^\uFEFF/, ""));
  } else if (lower.endsWith(".xlsx")) {
    const view = new DataView(bytes.buffer);
    let size = 0;
    let count = 0;
    for (let i = 0; i + 46 < bytes.length; i++) {
      if (view.getUint32(i, true) !== 0x02014b50) continue;
      count++;
      size += view.getUint32(i + 24, true);
      const nameLength = view.getUint16(i + 28, true);
      const name = new TextDecoder().decode(bytes.slice(i + 46, i + 46 + nameLength));
      if (/vbaProject|externalLinks|embeddings/i.test(name))
        throw Error("No se admiten macros, vínculos externos ni objetos incrustados.");
      if (view.getUint16(i + 8, true) & 1) throw Error("No se admiten archivos cifrados.");
      i += 45 + nameLength + view.getUint16(i + 30, true) + view.getUint16(i + 32, true);
    }
    if (!count || count > 200 || size > 25 * 1024 * 1024)
      throw Error("XLSX supera los límites de estructura o tamaño descomprimido.");
    const { unzipSync, strFromU8 } = await import("fflate");
    for (const [name, content] of Object.entries(unzipSync(bytes)))
      if (name.endsWith(".xml") && /<(?:\w+:)?f(?:\s|>)/.test(strFromU8(content)))
        throw Error("El XLSX contiene fórmulas. Pega solo valores antes de importarlo.");
    const ExcelJS = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes as unknown as Parameters<typeof wb.xlsx.load>[0]);
    if (wb.worksheets.length !== 1) throw Error("El XLSX debe tener una sola hoja.");
    const ws = wb.worksheets[0];
    if (ws.rowCount > 501 || ws.columnCount > 30) throw Error("Máximo 500 filas y 30 columnas.");
    rows = [];
    ws.eachRow((row) => {
      const cells: string[] = [];
      for (let n = 1; n <= ws.columnCount; n++) {
        const cell = row.getCell(n);
        if (cell.type === ExcelJS.ValueType.Formula) throw Error("No se admiten fórmulas.");
        cells.push(cell.value instanceof Date ? cell.value.toISOString().slice(0, 10) : cell.text);
      }
      rows.push(cells);
    });
  } else throw Error("Selecciona un archivo CSV o XLSX.");
  if (rows.length < 2 || rows.length > 501 || rows.some((r) => r.length > 30))
    throw Error("Se requieren entre 1 y 500 filas y máximo 30 columnas.");
  return { headers: rows[0], rows: rows.slice(1) };
}
