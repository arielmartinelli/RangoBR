"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Icon } from "../icons";
import { useToast } from "../toast";

type Props = { url: string; name: string; tagline: string; accent: string; hasReview: boolean; hasWifi: boolean };

const qr = (text: string, dark = "#111111") => QRCode.toDataURL(text, { margin: 1, width: 900, errorCorrectionLevel: "M", color: { dark, light: "#ffffff" } });

export function QrTools({ url, name, tagline, accent, hasReview, hasWifi }: Props) {
  const [img, setImg] = useState("");
  const [tables, setTables] = useState(10);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => { qr(url).then(setImg); }, [url]);

  const features = ["Cardápio", hasReview && "Avaliar", hasWifi && "Wi-Fi"].filter(Boolean).join("  ·  ");

  /** un cartel: nombre, frase, QR grande, qué hay adentro y la dirección */
  async function drawCard(doc: import("jspdf").jsPDF, x: number, y: number, w: number, h: number, link: string, table?: number) {
    const pad = w * 0.08;
    doc.setDrawColor(accent); doc.setLineWidth(w * 0.006);
    doc.roundedRect(x + pad / 2, y + pad / 2, w - pad, h - pad, w * 0.03, w * 0.03);
    doc.setTextColor(accent);
    doc.setFont("helvetica", "bold"); doc.setFontSize(w * 0.13);
    doc.text(name, x + w / 2, y + h * 0.13, { align: "center", maxWidth: w - pad * 2 });
    doc.setFont("helvetica", "normal"); doc.setTextColor("#555555"); doc.setFontSize(w * 0.065);
    if (table) doc.text(`Mesa ${table}`, x + w / 2, y + h * 0.2, { align: "center" });
    else if (tagline) doc.text(tagline, x + w / 2, y + h * 0.2, { align: "center", maxWidth: w - pad * 2 });
    // QR dibujado como vector: nítido al imprimir y liviano (antes, como imagen, 10 cartones pesaban 24 MB)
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
    doc.setFont("helvetica", "normal"); doc.setFontSize(w * 0.06); doc.setTextColor(accent);
    doc.text(features, x + w / 2, y + h * 0.27 + size + h * 0.12, { align: "center" });
    doc.setTextColor("#999999"); doc.setFontSize(w * 0.042);
    doc.text(`${link.replace(/^https?:\/\//, "")}  ·  feito com Rango`, x + w / 2, y + h - pad * 0.9, { align: "center" });
  }

  async function downloadPoster() {
    setBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a5" });
      await drawCard(doc, 0, 0, 148, 210, url);
      doc.save(`qr-${slugify(name)}.pdf`);
      toast.show("PDF baixado");
    } finally { setBusy(false); }
  }

  async function downloadTables() {
    const n = Math.max(1, Math.min(200, tables));
    setBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      for (let i = 0; i < n; i++) {
        if (i > 0 && i % 4 === 0) doc.addPage();
        const k = i % 4;
        await drawCard(doc, (k % 2) * 105, Math.floor(k / 2) * 148.5, 105, 148.5, `${url}?mesa=${i + 1}`, i + 1);
      }
      doc.save(`qr-mesas-${slugify(name)}.pdf`);
      toast.show(`${n} cartões baixados`);
    } finally { setBusy(false); }
  }

  function downloadPng() {
    const a = document.createElement("a");
    a.href = img; a.download = `qr-${slugify(name)}.png`; a.click();
  }

  async function copy() {
    await navigator.clipboard.writeText(url).catch(() => {});
    toast.show("Link copiado");
  }

  return (
    <div className="pn-split pn-qr-split">
      <div className="pn-card pn-qr">
        <div className="pn-card-h"><h3>QR do local</h3></div>
        <div className="pn-qr-box">{img ? <img src={img} alt={`QR que abre ${url}`} /> : <span className="pn-qr-skel" />}</div>
        <button className="pn-url" onClick={copy} title="Copiar link">{url.replace(/^https?:\/\//, "")}</button>
        <div className="pn-qr-actions">
          <button className="pn-btn" onClick={downloadPoster} disabled={busy || !img}><Icon name="download" /><span>Cartaz em PDF</span></button>
          <button className="pn-mini" onClick={downloadPng} disabled={!img}><Icon name="download" />PNG</button>
        </div>
      </div>
      <div className="pn-card pn-form">
        <div className="pn-card-h"><h3>Cartões por mesa</h3></div>
        <p className="pn-help">Cada cartão mostra o número da mesa e o QR já abre a página com “Mesa N”. Saem 4 cartões por folha A4.</p>
        <label><span>Quantas mesas?</span><input type="number" min={1} max={200} value={tables} onChange={(e) => setTables(Number(e.target.value) || 1)} /></label>
        <button className="pn-btn" onClick={downloadTables} disabled={busy}><Icon name="download" /><span>{busy ? "Gerando…" : "Baixar cartões das mesas"}</span></button>
        <p className="pn-help">Dica: imprima em papel couché e plastifique, ou use displays de acrílico na mesa.</p>
      </div>
      {toast.node}
    </div>
  );
}

const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
