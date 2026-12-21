/** Textos de la landing en portugués (Brasil) y español. */
export type Lang = "pt" | "es";
export const LANGS: Lang[] = ["pt", "es"];

const pt = {
  nav: { how: "Como funciona", styles: "Estilos", plans: "Planos", faq: "Dúvidas", login: "Entrar" },
  hero: {
    badge: "Cardápio digital com QR para restaurantes",
    title1: "O QR do seu restaurante,",
    title2: "com a cara dele.",
    sub: "Seu cliente escaneia e encontra o cardápio com fotos, o botão para avaliar no Google e a senha do Wi-Fi. Você muda tudo pelo celular, quando quiser.",
    cta: "Testar 7 dias grátis",
    cta2: "Ver demonstração",
    trust: ["Sem baixar app", "Pronto em um dia", "Feito para o Brasil"],
    tryStyle: "Experimente um estilo",
  },
  how: {
    title: "Como funciona",
    sub: "Em três passos o seu restaurante está no ar.",
    steps: [
      { t: "Cadastre o cardápio", d: "Fotos, preços e categorias pelo painel, direto do celular. Marque o que acabou com um toque." },
      { t: "Escolha o estilo", d: "Quatro temas com animações próprias. Troque quando quiser e veja a prévia na hora." },
      { t: "Imprima o QR", d: "Cartaz e cartões por mesa prontos em PDF. O cliente escaneia e pronto." },
    ],
  },
  features: {
    title: "Tudo o que o cliente procura, num só QR",
    items: [
      { t: "Cardápio sempre certo", d: "Mudou o preço ou acabou o prato? Atualize em segundos e já aparece para o cliente." },
      { t: "Mais avaliações no Google", d: "O botão de avaliar fica a um toque. Você acompanha quantos clicaram." },
      { t: "Wi-Fi sem perguntar", d: "A senha aparece na tela com um botão para copiar. Menos garçom ocupado." },
      { t: "Números do seu salão", d: "Escaneios por dia, quem abriu o cardápio e quem copiou o Wi-Fi." },
    ],
  },
  inside: {
    title: "Do pedido na mesa ao fechamento do caixa",
    sub: "O garçom, a cozinha e você veem o mesmo pedido, na hora. Estas são as telas de verdade.",
    shots: [
      { t: "Garçom", d: "Quem chamou, quem pediu a conta e quanto falta pagar. No celular dele." },
      { t: "Cozinha e bar", d: "Os pedidos chegam por ordem, com o tempo de espera. Dá para imprimir a comanda." },
      { t: "Você", d: "O que entrou hoje, os pratos mais pedidos e o caixa do dia." },
    ],
  },
  styles: {
    title: "Escolha o estilo do seu lugar",
    sub: "Toque em um tema para ver o mesmo cardápio com outra cara.",
    open: "Abrir prévia",
  },
  plans: {
    title: "Planos",
    available: "Disponível",
    soon: "Em breve",
    cardapio: {
      name: "Rango Cardápio",
      items: ["QR do local com página própria", "Cardápio digital com fotos", "Botão de avaliar no Google e Wi-Fi", "Painel para editar tudo pelo celular", "QR e cartões de mesa para imprimir", "Métricas de escaneios e avaliações"],
      cta: "Ver demonstração",
    },
    garcom: {
      name: "Rango Garçom",
      items: ["Tudo do Rango Cardápio", "Pedido direto da mesa, por comanda", "Chamar garçom e pedir a conta", "App do garçom com avisos no celular", "Tela da cozinha e do bar", "Conta com Pix, impressão e caixa do dia"],
      cta: "Testar pedido na mesa",
    },
  },
  faq: {
    title: "Dúvidas frequentes",
    items: [
      { q: "O cliente precisa baixar algum aplicativo?", a: "Não. Ele aponta a câmera do celular para o QR e a página abre no navegador, em qualquer celular." },
      { q: "Como eu mudo o cardápio?", a: "Pelo painel, do celular ou do computador. Você muda preço, foto e disponibilidade e o cliente vê na hora." },
      { q: "Preciso reimprimir o QR quando mudo algo?", a: "Não. O QR sempre abre a mesma página, e a página mostra o cardápio atualizado." },
      { q: "Quanto tempo leva para começar?", a: "Com o cardápio em mãos, dá para deixar tudo pronto no mesmo dia." },
      { q: "Como começo o teste?", a: "Fale com a gente pelo Instagram. Criamos o acesso do seu restaurante e você usa tudo por 7 dias, grátis." },
    ],
  },
  final: { title: "Veja como fica no seu restaurante", sub: "São 7 dias grátis com tudo liberado. Chame a gente no Instagram.", cta: "Testar 7 dias grátis", cta2: "Ver demonstração" },
  footer: "Rango · feito para restaurantes do Brasil",
  langLabel: "Idioma",
};

const es: typeof pt = {
  nav: { how: "Cómo funciona", styles: "Estilos", plans: "Planes", faq: "Preguntas", login: "Entrar" },
  hero: {
    badge: "Menú digital con QR para restaurantes",
    title1: "El QR de tu restaurante,",
    title2: "con su propia cara.",
    sub: "Tu cliente escanea y encuentra el menú con fotos, el botón para dejar una reseña en Google y la clave del Wi-Fi. Vos cambiás todo desde el celular, cuando quieras.",
    cta: "Probar 7 días gratis",
    cta2: "Ver demo",
    trust: ["Sin descargar apps", "Listo en un día", "Hecho para Brasil"],
    tryStyle: "Probá un estilo",
  },
  how: {
    title: "Cómo funciona",
    sub: "En tres pasos tu restaurante está online.",
    steps: [
      { t: "Cargá el menú", d: "Fotos, precios y categorías desde el panel, directo del celular. Marcá lo que se agotó con un toque." },
      { t: "Elegí el estilo", d: "Cuatro temas con animaciones propias. Cambialo cuando quieras y mirá la vista previa al instante." },
      { t: "Imprimí el QR", d: "Cartel y tarjetas por mesa listos en PDF. El cliente escanea y listo." },
    ],
  },
  features: {
    title: "Todo lo que busca el cliente, en un solo QR",
    items: [
      { t: "Menú siempre al día", d: "¿Cambió el precio o se terminó el plato? Lo actualizás en segundos y el cliente ya lo ve." },
      { t: "Más reseñas en Google", d: "El botón para opinar queda a un toque. Ves cuántos lo usaron." },
      { t: "Wi-Fi sin preguntar", d: "La clave aparece en pantalla con un botón para copiarla. Menos mozos ocupados." },
      { t: "Números de tu salón", d: "Escaneos por día, quién abrió el menú y quién copió el Wi-Fi." },
    ],
  },
  inside: {
    title: "Del pedido en la mesa al cierre de caja",
    sub: "El mozo, la cocina y vos ven el mismo pedido, al instante. Estas son las pantallas reales.",
    shots: [
      { t: "Mozo", d: "Quién llamó, quién pidió la cuenta y cuánto falta pagar. En su celular." },
      { t: "Cocina y barra", d: "Los pedidos llegan en orden, con el tiempo de espera. Se puede imprimir la comanda." },
      { t: "Vos", d: "Lo que entró hoy, los platos más pedidos y la caja del día." },
    ],
  },
  styles: {
    title: "Elegí el estilo de tu lugar",
    sub: "Tocá un tema para ver el mismo menú con otra cara.",
    open: "Abrir vista previa",
  },
  plans: {
    title: "Planes",
    available: "Disponible",
    soon: "Muy pronto",
    cardapio: {
      name: "Rango Cardápio",
      items: ["QR del local con página propia", "Menú digital con fotos", "Botón de reseñas en Google y Wi-Fi", "Panel para editar todo desde el celular", "QR y tarjetas de mesa para imprimir", "Métricas de escaneos y reseñas"],
      cta: "Ver demo",
    },
    garcom: {
      name: "Rango Garçom",
      items: ["Todo lo de Rango Cardápio", "Pedido directo desde la mesa, por comanda", "Llamar al mozo y pedir la cuenta", "App del mozo con avisos en el celular", "Pantalla de cocina y barra", "Cuenta con Pix, impresión y caja del día"],
      cta: "Probar pedido en la mesa",
    },
  },
  faq: {
    title: "Preguntas frecuentes",
    items: [
      { q: "¿El cliente tiene que descargar una app?", a: "No. Apunta la cámara del celular al QR y la página se abre en el navegador, en cualquier celular." },
      { q: "¿Cómo cambio el menú?", a: "Desde el panel, en el celular o la computadora. Cambiás precio, foto y disponibilidad y el cliente lo ve al instante." },
      { q: "¿Tengo que reimprimir el QR cuando cambio algo?", a: "No. El QR siempre abre la misma página, y la página muestra el menú actualizado." },
      { q: "¿Cuánto tarda en estar listo?", a: "Con el menú a mano, podés dejar todo listo el mismo día." },
      { q: "¿Cómo empiezo la prueba?", a: "Hablanos por Instagram. Creamos el acceso de tu restaurante y usás todo durante 7 días, gratis." },
    ],
  },
  final: { title: "Mirá cómo queda en tu restaurante", sub: "Son 7 días gratis con todo habilitado. Escribinos por Instagram.", cta: "Probar 7 días gratis", cta2: "Ver demo" },
  footer: "Rango · hecho para restaurantes de Brasil",
  langLabel: "Idioma",
};

export const DICT: Record<Lang, typeof pt> = { pt, es };
export type Dict = typeof pt;
