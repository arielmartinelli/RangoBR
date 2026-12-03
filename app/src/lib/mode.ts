/**
 * Modo claro / oscuro de todas las pantallas.
 * Se guarda en el aparato (localStorage "rango_mode": light | dark | auto; auto sigue al celular o la PC).
 * El script corre en <head> antes de pintar, así no hay parpadeo: deja en <html>
 *   data-mode="light|dark"  (el que se ve)   y   data-mode-pref="light|dark|auto"  (lo que eligió la persona)
 * Los temas y pantallas cambian sus colores con html[data-mode="dark"].
 */
export const MODE_KEY = "rango_mode";
export type ModePref = "light" | "dark" | "auto";

export const MODE_SCRIPT = `(function(){try{var d=document.documentElement,q=window.matchMedia("(prefers-color-scheme: dark)");
function a(){var p=localStorage.getItem("${MODE_KEY}");if(p!=="light"&&p!=="dark")p="auto";var r=p==="auto"?(q.matches?"dark":"light"):p;d.setAttribute("data-mode",r);d.setAttribute("data-mode-pref",p);d.style.colorScheme=r;}
a();window.__rangoMode=a;if(q.addEventListener)q.addEventListener("change",a);}catch(e){}})();`;
