import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { REMEMBER_COOKIE, rememberFrom, withRemember } from "./lib/remember";

/**
 * Con Supabase configurado, renueva la sesión (cookies) antes de entrar al painel o al superadmin.
 * En modo demo no hace nada.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || process.env.RANGO_DEMO === "1") return NextResponse.next();

  let response = NextResponse.next({ request });
  const remember = rememberFrom(request.cookies.get(REMEMBER_COOKIE)?.value);
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, withRemember(options, remember)));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/painel/:path*", "/admin/:path*", "/garcom/:path*", "/cozinha/:path*", "/api/staff/:path*"],
};
