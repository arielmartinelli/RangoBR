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
  out += `insert into public.restaurants (id, slug, name, initials, tagline, theme, plan, status, review_url, instagram, wifi_ssid, wifi_password, service_fee_pct, assignment_mode)
values (${[r.id, r.slug, r.name, r.initials, r.tagline, r.theme, r.plan, r.status, r.review_url, r.instagram, r.wifi_ssid, r.wifi_password, r.service_fee_pct, r.assignment_mode].map(q).join(", ")})
on conflict (id) do update set plan = excluded.plan, service_fee_pct = excluded.service_fee_pct, assignment_mode = excluded.assignment_mode;\n`;
}
// Rango Garçom: telas de preparo, praças y mesas (el equipo se crea desde el painel, cada uno con su contraseña)
for (const x of db.stations) out += `insert into public.stations (id, restaurant_id, name, position) values (${[x.id, x.restaurant_id, x.name, x.position].map(q).join(", ")}) on conflict (id) do nothing;\n`;
for (const x of db.sectors) out += `insert into public.sectors (id, restaurant_id, name, position) values (${[x.id, x.restaurant_id, x.name, x.position].map(q).join(", ")}) on conflict (id) do nothing;\n`;
for (const t of db.dining_tables) out += `insert into public.dining_tables (id, restaurant_id, sector_id, label, token, position) values (${[t.id, t.restaurant_id, t.sector_id, t.label, t.token, t.position].map(q).join(", ")}) on conflict (id) do nothing;\n`;
for (const c of db.categories) out += `insert into public.categories (id, restaurant_id, name, position, station_id) values (${[c.id, c.restaurant_id, c.name, c.position, c.station_id].map(q).join(", ")}) on conflict (id) do update set station_id = coalesce(public.categories.station_id, excluded.station_id);\n`;
for (const p of db.products) {
  out += `insert into public.products (id, restaurant_id, category_id, name, description, price_cents, photo_url, tag, available, position, options, allergens) values (${[p.id, p.restaurant_id, p.category_id, p.name, p.description, p.price_cents, SITE + p.photo_url, p.tag, p.available, p.position, JSON.stringify(p.options), p.allergens].map(q).join(", ")}) on conflict (id) do nothing;\n`;
}
writeFileSync(new URL("../supabase/seed.sql", import.meta.url), out);
console.log("supabase/seed.sql:", db.products.length, "productos");
