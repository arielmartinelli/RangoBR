// Servidor de desarrollo en MODO DEMO (datos en .data/demo-db.json), aunque .env.local tenga Supabase.
// Uso: npm run dev:demo -- -p 3200
import { spawn } from "node:child_process";

const child = spawn("npx", ["next", "dev", ...process.argv.slice(2)], { stdio: "inherit", shell: true, env: { ...process.env, RANGO_DEMO: "1" } });
child.on("exit", (code) => process.exit(code ?? 0));
