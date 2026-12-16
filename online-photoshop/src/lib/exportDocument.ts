import { flattenDocument } from "@/engine/canvasRenderer";
import { layerToDataUrl } from "@/engine/layerCanvas";
import type { EditorDocument } from "@/types/editor";

export type ExportFormat = "png" | "jpg" | "webp" | "pdf" | "json" | "wppsd";

export async function exportDocument(
  doc: EditorDocument,
  format: ExportFormat,
  quality = 0.92,
): Promise<Blob> {
  if (format === "json" || format === "wppsd") {
    const layers = doc.layers.map((layer) => ({
      ...layer,
      imageDataUrl:
        layer.kind === "raster" ? layerToDataUrl(layer.id) : layer.imageDataUrl,
    }));
    const payload = {
      version: 1,
      format: format === "wppsd" ? "wppsd" : "json",
      ...doc,
      layers,
    };
    return new Blob([JSON.stringify(payload)], { type: "application/json" });
  }

  const flat = flattenDocument(doc);

  if (format === "pdf") {
    // Minimal single-page PDF embedding a JPEG of the canvas
    const jpeg = await canvasToBlob(flat, "image/jpeg", quality);
    const jpegBytes = new Uint8Array(await jpeg.arrayBuffer());
    const pdf = buildSimplePdf(doc.width, doc.height, jpegBytes);
    return new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" });
  }

  const mime =
    format === "jpg"
      ? "image/jpeg"
      : format === "webp"
        ? "image/webp"
        : "image/png";
  return canvasToBlob(flat, mime, quality);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Export failed"))),
      type,
      quality,
    );
  });
}

/** Tiny single-image PDF (no external deps). */
function buildSimplePdf(w: number, h: number, jpeg: Uint8Array): Uint8Array {
  const encoder = new TextEncoder();
  const objects: Uint8Array[] = [];

  const add = (body: string | Uint8Array) => {
    objects.push(typeof body === "string" ? encoder.encode(body) : body);
  };

  add("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  add("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  add(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>\nendobj\n`,
  );
  const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
  add(
    `4 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`,
  );

  const imgHeader = encoder.encode(
    `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  const imgFooter = encoder.encode("\nendstream\nendobj\n");
  const imgObj = new Uint8Array(imgHeader.length + jpeg.length + imgFooter.length);
  imgObj.set(imgHeader, 0);
  imgObj.set(jpeg, imgHeader.length);
  imgObj.set(imgFooter, imgHeader.length + jpeg.length);
  add(imgObj);

  // Assemble with xref
  const header = encoder.encode("%PDF-1.4\n");
  const parts: Uint8Array[] = [header];
  const offsets: number[] = [0];
  let offset = header.length;
  for (const obj of objects) {
    offsets.push(offset);
    parts.push(obj);
    offset += obj.length;
  }
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF`;
  parts.push(encoder.encode(xref));

  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
