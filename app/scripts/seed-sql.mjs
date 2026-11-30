// Genera supabase/seed.sql a partir de src/lib/db/seed.ts (los mismos datos que el modo demo).
// Uso: npm run seed:sql
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const src = readFileSync(new URL("../src/lib/db/seed.ts", import.meta.url), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = await import("data:text/javascript," + encodeURIComponent(js));
const db = mod.demoSeed();
const q = (v) => (v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const SITE = process.env.SEED_SITE_URL ?? "";

let out = `-- Rango · restaurante demo (generado por scripts/seed-sql.mjs, no editar a mano)
-- Correr después de schema.sql. Para entrar al painel, crear un usuario en Supabase > Authentication
-- y después: insert into public.members (restaurant_id, user_id) values ('${db.restaurants[0].id}', '<id del usuario>');
`;
for (const r of db.restaurants) {
  out += `insert into public.restaurants (id, slug, name, initials, tagline, theme, plan, status, review_url, instagram, wifi_ssid, wifi_password)
values (${[r.id, r.slug, r.name, r.initials, r.tagline, r.theme, r.plan, r.status, r.review_url, r.instagram, r.wifi_ssid, r.wifi_password].map(q).join(", ")})
on conflict (id) do nothing;\n`;
}
for (const c of db.categories) out += `insert into public.categories (id, restaurant_id, name, position) values (${[c.id, c.restaurant_id, c.name, c.position].map(q).join(", ")}) on conflict (id) do nothing;\n`;
for (const p of db.products) {
  out += `insert into public.products (id, restaurant_id, category_id, name, description, price_cents, photo_url, tag, available, position) values (${[p.id, p.restaurant_id, p.category_id, p.name, p.description, p.price_cents, SITE + p.photo_url, p.tag, p.available, p.position].map(q).join(", ")}) on conflict (id) do nothing;\n`;
}
writeFileSync(new URL("../supabase/seed.sql", import.meta.url), out);
console.log("supabase/seed.sql:", db.products.length, "productos");
