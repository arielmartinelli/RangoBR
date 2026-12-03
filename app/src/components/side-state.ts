"use client";

import { useSyncExternalStore } from "react";

/** barra lateral recogida (solo íconos) o abierta: queda guardado en este aparato */
const KEY = "rango-side-collapsed";
const EVENT = "rango-side";
const subscribe = (cb: () => void) => {
  addEventListener(EVENT, cb);
  addEventListener("storage", cb);
  return () => { removeEventListener(EVENT, cb); removeEventListener("storage", cb); };
};
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

export function useCollapsed(): [boolean, () => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  const toggle = () => {
    try { localStorage.setItem(KEY, collapsed ? "0" : "1"); } catch { /* sin almacenamiento */ }
    dispatchEvent(new Event(EVENT));
  };
  return [collapsed, toggle];
}

/** ¿el elemento se ve? (los pasos del tutorial sobre partes ocultas se saltean) */
export const firstVisible = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((el) => el.getClientRects().length > 0) ?? null;
export const visible = (sel: string) => firstVisible(sel) !== null;
