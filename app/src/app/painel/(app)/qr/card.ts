import QRCode from "qrcode";
import type { jsPDF } from "jspdf";

export type CardInfo = { name: string; tagline: string; accent: string; features: string };

/**
 * Un cartel para imprimir: nombre, frase (o "Mesa N"), QR grande, qué hay adentro y la dirección.
 * El QR va dibujado como vector: nítido al imprimir y liviano (como imagen, 10 cartones pesaban 24 MB).
 */
export function drawCard(doc: jsPDF, x: number, y: number, w: number, h: number, link: string, info: CardInfo, table?: string) {
  const pad = w * 0.08;
  doc.setDrawColor(info.accent); doc.setLineWidth(w * 0.006);
  doc.roundedRect(x + pad / 2, y + pad / 2, w - pad, h - pad, w * 0.03, w * 0.03);
  doc.setTextColor(info.accent);
  doc.setFont("helvetica", "bold"); doc.setFontSize(w * 0.13);
  doc.text(info.name, x + w / 2, y + h * 0.13, { align: "center", maxWidth: w - pad * 2 });
  doc.setFont("helvetica", "normal"); doc.setTextColor("#555555"); doc.setFontSize(w * 0.065);
  if (table) { doc.setFont("helvetica", "bold"); doc.text(`Mesa ${table}`, x + w / 2, y + h * 0.2, { align: "center" }); doc.setFont("helvetica", "normal"); }
  else if (info.tagline) doc.text(info.tagline, x + w / 2, y + h * 0.2, { align: "center", maxWidth: w - pad * 2 });
  const size = w * 0.62;
  const code = QRCode.create(link, { errorCorrectionLevel: "M" });
  const n = code.modules.size, cell = size / n, qx = x + (w - size) / 2, qy = y + h * 0.27;
  doc.setFillColor("#111111");
  for (let r = 0; r < n; r++) {
    let run = -1;
    for (let c = 0; c <= n; c++) {
      const dark = c < n && code.modules.get(r, c);
      if (dark && run < 0) run = c;
      if (!dark && run >= 0) { doc.rect(qx + run * cell, qy + r * cell, (c - run) * cell + 0.02, cell + 0.02, "F"); run = -1; }
    }
  }
  doc.setTextColor("#111111"); doc.setFont("helvetica", "bold"); doc.setFontSize(w * 0.08);
  doc.text("Aponte a câmera do celular", x + w / 2, y + h * 0.27 + size + h * 0.07, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(w * 0.06); doc.setTextColor(info.accent);
  doc.text(info.features, x + w / 2, y + h * 0.27 + size + h * 0.12, { align: "center" });
  doc.setTextColor("#999999"); doc.setFontSize(w * 0.042);
  const shown = table ? link.replace(/^https?:\/\//, "").replace(/\/m\/.*$/, "") : link.replace(/^https?:\/\//, "");
  doc.text(`${shown}  ·  feito com Rango`, x + w / 2, y + h - pad * 0.9, { align: "center" });
}

/** 4 cartones por hoja A4 */
export async function tableCardsPdf(cards: { link: string; table: string }[], info: CardInfo, file: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  cards.forEach((c, i) => {
    if (i > 0 && i % 4 === 0) doc.addPage();
    const k = i % 4;
    drawCard(doc, (k % 2) * 105, Math.floor(k / 2) * 148.5, 105, 148.5, c.link, info, c.table);
  });
  doc.save(file);
}

export const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
