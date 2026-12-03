import "server-only";

/**
 * E-mails del Rango (invitación y recuperar contraseña) con Resend.
 * Sin RESEND_API_KEY no se manda nada: el link igual se puede copiar y mandar por WhatsApp
 * desde el superadmin o desde Equipe.
 *   RESEND_API_KEY  clave de resend.com (solo en el servidor)
 *   RESEND_FROM     remitente de un dominio verificado, ej. "Rango <acesso@rango.com.br>"
 */
const KEY = (process.env.RESEND_API_KEY ?? "").trim();
const FROM = (process.env.RESEND_FROM ?? "").trim() || "Rango <onboarding@resend.dev>";
export const EMAIL_ENABLED = Boolean(KEY);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string, cta: { label: string; url: string }, foot: string) {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#FBF6EE;font-family:Arial,Helvetica,sans-serif;color:#1C1714">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;padding:32px">
<tr><td style="font-size:22px;font-weight:800;letter-spacing:-.5px"><span style="color:#E8572A">&#9679;</span> rango</td></tr>
<tr><td style="padding-top:22px;font-size:22px;font-weight:800;line-height:1.2">${esc(title)}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#5E554C">${body}</td></tr>
<tr><td style="padding-top:24px"><a href="${esc(cta.url)}" style="display:inline-block;background:#E8572A;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 24px;border-radius:999px">${esc(cta.label)}</a></td></tr>
<tr><td style="padding-top:22px;font-size:12.5px;line-height:1.5;color:#8A8077">${foot}<br><br>Se o botão não funcionar, copie este link:<br><span style="word-break:break-all;color:#5E554C">${esc(cta.url)}</span></td></tr>
</table></td></tr></table></body></html>`;
}

async function send(to: string, subject: string, html: string): Promise<boolean> {
  if (!KEY) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, html }),
    });
    if (!res.ok) console.error("[rango email] Resend respondió", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) {
    console.error("[rango email] no se pudo enviar:", (e as Error).message);
    return false;
  }
}

export function sendInviteEmail(to: string, restaurant: string, url: string) {
  return send(to, `Seu painel do ${restaurant} no Rango está pronto`, layout(
    "Bem-vindo ao Rango!",
    `O painel do <b>${esc(restaurant)}</b> já está criado. Crie sua senha para entrar, montar o cardápio e cadastrar sua equipe. Você tem <b>7 dias grátis</b> para testar tudo.`,
    { label: "Criar minha senha", url },
    "Este link vale por 7 dias e só pode ser usado uma vez.",
  ));
}

export function sendResetEmail(to: string, url: string) {
  return send(to, "Crie uma nova senha do Rango", layout(
    "Esqueceu sua senha?",
    "Sem problema. Toque no botão para criar uma nova senha.",
    { label: "Criar nova senha", url },
    "O link vale por 2 horas. Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.",
  ));
}
