/** idioma de los botones de la página del cliente (los platos quedan como los escribió el local) */
export type GuestLang = "pt" | "es" | "en";

/** el idioma del celular; el cliente lo puede cambiar en la página y queda guardado ahí */
export function guestLang(h: Headers): GuestLang {
  const first = (h.get("accept-language") ?? "").trim().slice(0, 2).toLowerCase();
  return first === "es" || first === "en" ? first : "pt";
}
