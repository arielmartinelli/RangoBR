import "server-only";
import { cookies, headers } from "next/headers";
import { LANG_COOKIE, makeT, pickLang, type Lang, type T } from "./lang";

export async function getLang(): Promise<Lang> {
  return pickLang((await cookies()).get(LANG_COOKIE)?.value, (await headers()).get("accept-language"));
}

export async function getT(): Promise<T> {
  return makeT(await getLang());
}
