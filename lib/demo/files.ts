import type { State, Asset, Attachment, ImportRow } from "./schema";
import { can, condition, hours, maintenance } from "./engine";
export function download(
  data: BlobPart,
  name: string,
  type = "text/plain;charset=utf-8",
) {
  const blob = new Blob([data], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export const csvCell = (v: unknown) => {
  let t = String(v ?? "");
  if (/^[=+@-]/.test(t.trimStart())) t = "'" + t;
  return '"' + t.replaceAll('"', '""') + '"';
};
export function csv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}
export function exportFleet(s: State, actor: string, financial = false) {
  const user = s.users.find((u) => u.id === actor);
  if (!can(user, "exportar") || (financial && !can(user, "costos")))
    throw Error("No tienes permiso para exportar estos datos.");
  download(
    csv([
      [
        "Código",
        "Marca",
        "Modelo",
        "Serie",
        "Energía",
        "Capacidad kg",
        "Cliente",
        "Sede",
        "Estado",
        "Horas acumuladas",
        "Mantenimiento",
        ...(financial ? ["Costo de compra COP"] : []),
      ],
      ...s.assets
        .filter((a) => !a.archived)
        .map((a) => {
          const site = s.sites.find((t) => t.id === a.siteId);
          return [
            a.code,
            a.brand,
            a.model,
            a.serial,
            a.energy,
            a.capacity,
            s.clients.find((c) => c.id === site?.clientId)?.name,
            site?.name,
            condition(s, a),
            hours(s, a),
            maintenance(s, a),
            ...(financial ? [a.cost] : []),
          ];
        }),
    ]),
    financial ? "AlbaLift-costos.csv" : "AlbaLift-flota.csv",
    "text/csv;charset=utf-8",
  );
}
export async function pdf(
  title: string,
  lines: string[],
  name: string,
  qr?: string,
) {
  const [{ PDFDocument, rgb }, { default: fontkit }] = await Promise.all([
    import("pdf-lib"),
    import("@pdf-lib/fontkit"),
  ]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fontBytes = await fetch(
    new URL("fonts/DejaVuSans.ttf", document.baseURI),
  ).then((r) => {
    if (!r.ok) throw Error("No se pudo cargar la fuente PDF.");
    return r.arrayBuffer();
  });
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
      const pieces =
        word.length > 70 ? (word.match(/.{1,70}/g) ?? [word]) : [word];
      for (const piece of pieces) {
        if (font.widthOfTextAtSize(line + " " + piece, size) > 499 && line) {
          if (y < 60) newPage();
          page.drawText(line, {
            x: 48,
            y,
            size,
            font,
            color: rgb(0.1, 0.2, 0.23),
          });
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
  draw(
    "DEMOSTRACIÓN · Datos de ejemplo · " + new Date().toLocaleString("es-CO"),
    9,
  );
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
export function assetPdf(s: State, a: Asset) {
  const site = s.sites.find((t) => t.id === a.siteId);
  return pdf(
    `Ficha de equipo · ${a.code}`,
    [
      `${a.brand} ${a.model} · Serie: ${a.serial || "Sin dato"}`,
      `Energía: ${a.energy} · Capacidad: ${a.capacity} kg`,
      `Estado técnico: ${condition(s, a)} · Comercial: ${a.commercial}`,
      `Última sede confirmada: ${site?.name ?? "Sin ubicación"}`,
      `Horas acumuladas: ${hours(s, a)} · Mantenimiento: ${maintenance(s, a)}`,
      ...s.plans
        .filter((p) => p.assetId === a.id)
        .map(
          (p) =>
            `${p.task.name}: cada ${p.task.hours ?? "—"} h / ${p.task.calendar ?? "—"} ${p.task.unit}. Base: ${p.baseHours ?? "Pendiente"} h · ${p.baseDate ?? "Pendiente"}`,
        ),
    ],
    `${a.code}-ficha.pdf`,
  );
}
export async function qrData(id: string) {
  const QR = await import("qrcode");
  const url = new URL(document.baseURI);
  url.hash = "equipo/" + encodeURIComponent(id);
  return QR.toDataURL(url.href, {
    width: 384,
    margin: 2,
    errorCorrectionLevel: "M",
  });
}
export async function prepareAttachment(
  file: File,
): Promise<Pick<Attachment, "data" | "mime" | "size" | "name">> {
  if (file.size > 10 * 1024 * 1024) throw Error("Máximo 10 MB por archivo.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (
    file.name.toLowerCase().endsWith(".pdf") &&
    new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-"
  ) {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(bytes);
    if (doc.isEncrypted || doc.getPageCount() > 200)
      throw Error("PDF cifrado o con más de 200 páginas.");
    return {
      data: await dataURL(file),
      mime: "application/pdf",
      size: file.size,
      name: file.name,
    };
  }
  const jpeg = bytes[0] === 255 && bytes[1] === 216;
  const png =
    bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  if (!jpeg && !png)
    throw Error("Solo imágenes JPEG/PNG y documentos PDF válidos.");
  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > 50000000) {
    bitmap.close();
    throw Error("Imagen demasiado grande.");
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw Error("No se pudo procesar la imagen.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("No se pudo comprimir."))),
      "image/jpeg",
      0.78,
    ),
  );
  return {
    data: await dataURL(blob),
    mime: "image/jpeg",
    size: blob.size,
    name: file.name.replace(/\.[^.]+$/, ".jpg"),
  };
}
const dataURL = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
export function downloadAttachment(f: Attachment) {
  const a = document.createElement("a");
  a.href = f.data;
  a.download = f.name;
  a.click();
}
export function parseCsv(text: string): string[][] {
  const delimiter = text.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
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
export async function readImport(
  file: File,
): Promise<{ headers: string[]; rows: string[][]; hash: string }> {
  if (file.size > 5 * 1024 * 1024) throw Error("El archivo supera 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let rows: string[][];
  if (file.name.toLowerCase().endsWith(".csv")) {
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("windows-1252").decode(bytes);
    }
    rows = parseCsv(text.replace(/^\uFEFF/, ""));
  } else if (file.name.toLowerCase().endsWith(".xlsx")) {
    // Inspect ZIP central directory before decompression to bound the entire workbook.
    const view = new DataView(bytes.buffer);
    let size = 0,
      count = 0;
    for (let i = 0; i + 46 < bytes.length; i++) {
      if (view.getUint32(i, true) !== 0x02014b50) continue;
      count++;
      size += view.getUint32(i + 24, true);
      const nameLength = view.getUint16(i + 28, true);
      const name = new TextDecoder().decode(
        bytes.slice(i + 46, i + 46 + nameLength),
      );
      if (/vbaProject|externalLinks|embeddings/i.test(name))
        throw Error(
          "No se admiten macros, vínculos externos ni objetos incrustados.",
        );
      if (view.getUint16(i + 8, true) & 1)
        throw Error("No se admiten archivos cifrados.");
      i +=
        45 +
        nameLength +
        view.getUint16(i + 30, true) +
        view.getUint16(i + 32, true);
    }
    if (!count || count > 200 || size > 25 * 1024 * 1024)
      throw Error(
        "XLSX supera los límites de estructura o tamaño descomprimido.",
      );
    const { unzipSync, strFromU8 } = await import("fflate");
    const entries = unzipSync(bytes);
    for (const [name, content] of Object.entries(entries))
      if (
        name.endsWith(".xml") &&
        /<(?:\w+:)?f(?:\s|>)/.test(strFromU8(content))
      )
        throw Error(
          "El XLSX contiene fórmulas. Pega solo valores antes de importarlo.",
        );
    const ExcelJS = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes as unknown as Parameters<typeof wb.xlsx.load>[0]);
    if (wb.worksheets.length !== 1)
      throw Error("El XLSX debe tener una sola hoja.");
    const ws = wb.worksheets[0];
    if (ws.rowCount > 501 || ws.columnCount > 30)
      throw Error("Máximo 500 filas y 30 columnas.");
    rows = [];
    ws.eachRow((row) => {
      const cells: string[] = [];
      for (let n = 1; n <= ws.columnCount; n++) {
        const cell = row.getCell(n);
        if (cell.type === ExcelJS.ValueType.Formula)
          throw Error("No se admiten fórmulas.");
        cells.push(
          cell.value instanceof Date
            ? cell.value.toISOString().slice(0, 10)
            : cell.text,
        );
      }
      rows.push(cells);
    });
  } else throw Error("Selecciona un archivo CSV o XLSX.");
  if (rows.length < 2 || rows.length > 501 || rows.some((r) => r.length > 30))
    throw Error("Se requieren entre 1 y 500 filas y máximo 30 columnas.");
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  )
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
  return { headers: rows[0], rows: rows.slice(1), hash };
}
export const importColumns = [
  "codigo",
  "marca",
  "modelo",
  "serie",
  "energia",
  "capacidad_kg",
  "sede_id",
  "horometro",
] as const;
export function mapImport(
  rows: string[][],
  mapping: Record<string, number>,
  s: State,
) {
  return rows.map((r, i) => {
    const get = (k: string) => r[mapping[k]]?.trim() ?? "";
    const data: ImportRow = {
      code: get("codigo"),
      brand: get("marca"),
      model: get("modelo"),
      serial: get("serie"),
      energy: get("energia") || "Otro",
      capacity: Number(get("capacidad_kg").replace(",", ".")),
      siteId: get("sede_id"),
      reading: Number(get("horometro").replace(",", ".")),
    };
    const errors: string[] = [];
    if (!data.code || !data.brand || !data.model)
      errors.push("Código, marca y modelo obligatorios");
    if (!Number.isFinite(data.capacity) || data.capacity <= 0)
      errors.push("Capacidad no válida");
    if (!Number.isFinite(data.reading) || data.reading < 0)
      errors.push("Horómetro no válido");
    if (!["GLP", "Diésel", "Eléctrico", "Otro"].includes(data.energy))
      errors.push("Energía no válida");
    if (
      data.siteId &&
      !s.sites.some((t) => t.id === data.siteId && !t.archived)
    )
      errors.push("sede_id no coincide");
    if (
      Object.values(data).some((x) => typeof x === "string" && /^[=+@]/.test(x))
    )
      errors.push("Valores con apariencia de fórmula no admitidos");
    return { line: i + 2, data, errors };
  });
}
