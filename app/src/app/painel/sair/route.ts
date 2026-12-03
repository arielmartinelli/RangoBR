import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";

/**
 * Salir. Es un POST de formulario común (no una server action) para que el navegador cargue
 * la página de login de cero: si no, los estilos del tema del restaurante quedan pegados.
 */
export async function POST(req: NextRequest) {
  await db.signOut();
  return NextResponse.redirect(new URL("/painel/login", req.url), 303);
}
