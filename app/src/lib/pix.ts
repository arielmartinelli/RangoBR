/**
 * Pix "copia e cola" (BR Code estático del Banco Central, con el valor puesto).
 * No confirma el pago: la caja mira su banco y lo registra a mano.
 */
export type PixAccount = { pix_key?: string; pix_name?: string; pix_city?: string; name: string };

const tlv = (id: string, v: string) => `${id}${String(v.length).padStart(2, "0")}${v}`;
/** solo letras sin acento, números y espacios (lo que aceptan todos los bancos) */
const ascii = (s: string, max: number) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();

function crc16(s: string) {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** deja la clave como la espera el banco; null si no parece una clave Pix */
export function normPixKey(raw: string): string | null {
  const k = raw.trim();
  if (!k) return "";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k) && k.length <= 77) return k.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return k.toLowerCase();
  const d = k.replace(/\D/g, "");
  if (k.startsWith("+")) return d.length >= 12 && d.length <= 14 ? `+${d}` : null;
  if (/[a-z]/i.test(k)) return null;
  if (d.length === 14) return d; // CNPJ
  // 11 dígitos puede ser CPF o celular: con paréntesis es un celular
  if (d.length === 11) return /\(/.test(k) ? `+55${d}` : d;
  return null;
}

export function pixCode(a: PixAccount, amountCents: number): string | null {
  if (!a.pix_key || amountCents <= 0) return null;
  const body = tlv("00", "01")
    + tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", a.pix_key))
    + tlv("52", "0000") + tlv("53", "986") + tlv("54", (amountCents / 100).toFixed(2)) + tlv("58", "BR")
    + tlv("59", ascii(a.pix_name || a.name, 25) || "RESTAURANTE") + tlv("60", ascii(a.pix_city || "BRASIL", 15) || "BRASIL")
    + tlv("62", tlv("05", "***")) + "6304";
  return body + crc16(body);
}
