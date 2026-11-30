import Link from "next/link";
import { THEMES } from "@/lib/db/types";
import { THEME_META } from "@/lib/themes";

const DEMO = "/boteco-da-vila";

const FEATURES = [
  { t: "Um QR, tudo junto", d: "Cardápio, avaliação no Google, Wi-Fi e Instagram numa página só, sem baixar app." },
  { t: "Mais avaliações no Google", d: "O botão de avaliar fica a um toque. Você acompanha quantos clicaram no painel." },
  { t: "Cardápio sempre certo", d: "Mudou o preço ou acabou o prato? Muda no celular e já aparece para o cliente." },
  { t: "Com a cara do seu lugar", d: "Quatro estilos com animações próprias: do boteco ao restaurante de alta gastronomia." },
];

export default function Home() {
  return (
    <main className="min-h-dvh bg-cream font-sans text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <span className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-brand text-white">R</span> Rango
        </span>
        <Link href="/painel/login" className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-ink/15 transition hover:bg-white">Entrar</Link>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 md:grid-cols-[1.1fr_.9fr] md:pt-16">
        <div className="animate-[rise_.8s_cubic-bezier(.2,.8,.2,1)_both]">
          <p className="mb-4 inline-block rounded-full bg-sand px-3 py-1 text-sm font-semibold text-brand-dark">Cardápio digital para restaurantes</p>
          <h1 className="font-display text-5xl leading-[.95] font-extrabold tracking-tight text-balance md:text-7xl">O QR do seu restaurante, com a cara dele.</h1>
          <p className="mt-6 max-w-xl text-lg text-ink/70 text-pretty">Seu cliente escaneia e encontra o cardápio, o botão para avaliar no Google e a senha do Wi-Fi. Você muda tudo pelo celular, quando quiser.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={DEMO} className="rounded-full bg-brand px-6 py-3.5 font-semibold text-white shadow-[0_12px_30px_-10px_rgba(232,87,42,.7)] transition hover:bg-brand-dark active:scale-[.98]">Ver demonstração</a>
            <a href="#planos" className="rounded-full bg-white px-6 py-3.5 font-semibold ring-1 ring-ink/10 transition hover:ring-ink/25">Ver planos</a>
          </div>
        </div>
        <div className="relative mx-auto animate-[rise_1s_.15s_cubic-bezier(.2,.8,.2,1)_both]">
          <div className="absolute -inset-10 rounded-full bg-brand/15 blur-3xl" />
          <div className="relative h-[600px] w-[300px] rounded-[44px] bg-ink p-2.5 shadow-[0_40px_80px_-30px_rgba(28,23,20,.6)]">
            <iframe src={`${DEMO}?preview=1`} title="Demonstração do Rango" className="size-full rounded-[34px] bg-white" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="grid gap-4 md:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.t} className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
              <h3 className="font-display text-xl font-extrabold tracking-tight">{f.t}</h3>
              <p className="mt-2 text-[15px] text-ink/65">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <h2 className="font-display text-4xl font-extrabold tracking-tight">Escolha o estilo</h2>
        <p className="mt-2 text-ink/65">Toque para ver o mesmo cardápio em cada tema.</p>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {THEMES.map((id) => (
            <a key={id} href={`${DEMO}?tema=${id}&preview=1`} className="group rounded-3xl bg-white p-3 ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-xl">
              <span className="flex h-28 overflow-hidden rounded-2xl">{THEME_META[id].pal.map((c) => <i key={c} className="flex-1" style={{ background: c }} />)}</span>
              <b className="mt-3 block px-1 font-display text-lg">{THEME_META[id].name}</b>
              <small className="block px-1 pb-1 text-ink/60">{THEME_META[id].desc}</small>
            </a>
          ))}
        </div>
      </section>

      <section id="planos" className="mx-auto max-w-6xl px-5 pb-24">
        <h2 className="font-display text-4xl font-extrabold tracking-tight">Planos</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl bg-white p-7 ring-2 ring-brand">
            <p className="text-sm font-semibold text-brand-dark">Disponível</p>
            <h3 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Rango Cardápio</h3>
            <ul className="mt-5 grid gap-2 text-[15px] text-ink/75">
              <li>QR do local com página própria</li><li>Cardápio digital com fotos</li><li>Botão de avaliar no Google e Wi-Fi</li><li>Painel para editar tudo pelo celular</li><li>QR e cartões de mesa prontos para imprimir</li><li>Métricas de escaneios e avaliações</li>
            </ul>
          </div>
          <div className="rounded-3xl bg-ink p-7 text-cream">
            <p className="text-sm font-semibold text-brand">Em breve</p>
            <h3 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Rango Garçom</h3>
            <ul className="mt-5 grid gap-2 text-[15px] text-cream/75">
              <li>Tudo do Rango Cardápio</li><li>Pedido direto da mesa, por comanda</li><li>Chamar garçom e pedir a conta</li><li>Tela da cozinha e do bar</li><li>Pix na mesa e mapa do salão</li>
            </ul>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink/10 py-8 text-center text-sm text-ink/55">Rango · feito para restaurantes do Brasil</footer>
    </main>
  );
}
