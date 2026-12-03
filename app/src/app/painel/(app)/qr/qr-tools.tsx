"use client";

import { useT } from "@/components/lang";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Icon } from "../icons";
import { useToast } from "../toast";
import { drawCard, slugify, tableCardsPdf } from "./card";

type Props = { url: string; name: string; tagline: string; accent: string; hasReview: boolean; hasWifi: boolean };

const qr = (text: string, dark = "#111111") => QRCode.toDataURL(text, { margin: 1, width: 900, errorCorrectionLevel: "M", color: { dark, light: "#ffffff" } });

export function QrTools({ url, name, tagline, accent, hasReview, hasWifi }: Props) {
  const t = useT();
  const [img, setImg] = useState("");
  const [tables, setTables] = useState(10);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => { qr(url).then(setImg); }, [url]);

  const features = ["Cardápio", hasReview && "Avaliar", hasWifi && "Wi-Fi"].filter(Boolean).join("  ·  ");

  const info = { name, tagline, accent, features };

  async function downloadPoster() {
    setBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a5" });
      drawCard(doc, 0, 0, 148, 210, url, info);
      doc.save(`qr-${slugify(name)}.pdf`);
      toast.show(t("PDF baixado"));
    } finally { setBusy(false); }
  }

  async function downloadTables() {
    const n = Math.max(1, Math.min(200, tables));
    setBusy(true);
    try {
      await tableCardsPdf(Array.from({ length: n }, (_, i) => ({ link: `${url}?mesa=${i + 1}`, table: String(i + 1) })), info, `qr-mesas-${slugify(name)}.pdf`);
      toast.show(t("{n} cartões baixados", { n }));
    } finally { setBusy(false); }
  }

  function downloadPng() {
    const a = document.createElement("a");
    a.href = img; a.download = `qr-${slugify(name)}.png`; a.click();
  }

  async function copy() {
    await navigator.clipboard.writeText(url).catch(() => {});
    toast.show(t("Link copiado"));
  }

  return (
    <div className="pn-split pn-qr-split">
      <div className="pn-card pn-qr">
        <div className="pn-card-h"><h3>{t("QR do local")}</h3></div>
        <div className="pn-qr-box">{img ? <img src={img} alt={`QR que abre ${url}`} /> : <span className="pn-qr-skel" />}</div>
        <button className="pn-url" onClick={copy} title={t("Copiar link")}>{url.replace(/^https?:\/\//, "")}</button>
        <div className="pn-qr-actions">
          <button className="pn-btn" onClick={downloadPoster} disabled={busy || !img}><Icon name="download" /><span>{t("Cartaz em PDF")}</span></button>
          <button className="pn-mini" onClick={downloadPng} disabled={!img}><Icon name="download" />{t("PNG")}</button>
        </div>
      </div>
      <div className="pn-card pn-form">
        <div className="pn-card-h"><h3>{t("Cartões por mesa")}</h3></div>
        <p className="pn-help">{t("Cada cartão mostra o número da mesa e o QR já abre a página com “Mesa N”. Saem 4 cartões por folha A4.")}</p>
        <label><span>{t("Quantas mesas?")}</span><input type="number" min={1} max={200} value={tables} onChange={(e) => setTables(Number(e.target.value) || 1)} /></label>
        <button className="pn-btn" onClick={downloadTables} disabled={busy}><Icon name="download" /><span>{busy ? t("Gerando…") : t("Baixar cartões das mesas")}</span></button>
        <p className="pn-help">{t("Dica: imprima em papel couché e plastifique, ou use displays de acrílico na mesa.")}</p>
      </div>
      {toast.node}
    </div>
  );
}

