# Rango · Arquitectura

SaaS multi-restaurante para Brasil. Dos planes sobre la misma base de código:
**Rango Cardápio** (QR + links + cardápio + panel) y **Rango Garçom** (todo lo anterior + pedidos, garçons, cocina y caja).

---

## 1. Stack

El mismo que ya usamos en Mi Barrio Bar, así reutilizamos componentes y experiencia.

| Capa | Elección | Para qué |
|---|---|---|
| Frontend + backend | **Next.js 16 (App Router)** + React 19 + TypeScript | Todas las pantallas y las API routes / server actions |
| UI | Tailwind v4 + shadcn/ui + Phosphor Icons | Panel y vistas públicas |
| Base de datos | **Supabase Postgres** con RLS | Datos de todos los restaurantes aislados por `restaurant_id` |
| Auth | Supabase Auth | Dueños, gerentes, garçons, cocina, caja |
| Tiempo real | **Supabase Realtime** | Pedidos nuevos, chamar garçom, KDS, mapa de mesas |
| Archivos | Supabase Storage | Fotos de platos, logos |
| Notificaciones | **Web Push** (service worker, PWA) | Avisar al garçom en el celular aunque tenga la pantalla bloqueada |
| Hosting | Vercel | Deploy automático desde GitHub |
| Cobro de la suscripción | **Asaas** (Pix, boleto, tarjeta recurrente) | Cobrarle a los restaurantes |
| Pix de los comensales | PSP con Pix dinámico + webhook (Asaas / Efí / Mercado Pago) | "Pagar pelo Pix" desde la mesa |
| Nota fiscal | API de terceros (**Focus NFe**, PlugNotas o NFE.io) | Emitir NFC-e sin construir el motor fiscal |
| Impresión | Agente local liviano (fase 4) | Impresoras térmicas ESC/POS por sector |

Toda la interfaz va en **pt-BR**. El código y la base, en inglés.

**Temas**: las pantallas son las mismas para todos los locales. Cada tema es un archivo de estilos (tokens de color y tipografía) más un módulo de animaciones con la misma interfaz (`intro`, `addToCart`, `orderSent`, `callWaiter`, `loginSuccess`, `loginError`). Así, sumar un cuarto tema no toca el resto de la app.

---

## 2. Multi-tenant y URLs

Una sola app y una sola base. Cada restaurante es un registro en `restaurants` con un `slug` único.

```
userango.com.br                        landing de venta
userango.com.br/{slug}                 página del QR del local (reseñas, Wi-Fi, cardápio)
userango.com.br/{slug}/cardapio        cardápio digital (solo lectura)
userango.com.br/{slug}/m/{token}       cardápio con pedidos (QR de cada mesa, plan Garçom)

userango.com.br/painel                 panel del dueño (ambos planes)
userango.com.br/garcom                 PWA del garçom
userango.com.br/cozinha                KDS (cocina / bar / postres)
userango.com.br/caixa                  mapa de mesas + cierre de cuentas
userango.com.br/admin                  superadmin de Rango (nosotros)
```

- Arrancamos con **paths** (`/{slug}`). Los subdominios (`{slug}.userango.com.br`) y los dominios propios se pueden sumar después con middleware sin cambiar nada más.
- El QR de mesa lleva un **token aleatorio**, no el número de mesa, para que nadie pueda pedir en la mesa 5 desde su casa. El token se puede regenerar desde el panel.

### Control por plan
`restaurants.plan` vale `'cardapio'` o `'garcom'`, y `restaurants.status` vale `'trial' | 'active' | 'past_due' | 'canceled'`.
Una función `hasFeature(restaurant, 'orders')` decide qué se muestra. RLS también bloquea insertar pedidos si el plan no es `garcom`, así no depende solo del front.

---

## 3. Módulos

```
┌────────────────────────── Next.js (Vercel) ───────────────────────────┐
│                                                                        │
│  Público               Staff (PWA)                    Interno          │
│  ─────────             ───────────────────────────    ─────────        │
│  Links del QR          Painel  (dueño/gerente)        Admin Rango      │
│  Cardápio              Garçom  (celular)              Billing          │
│  Mesa / pedidos        Cozinha (KDS, tablet)                           │
│                        Caixa   (PDV, notebook)                         │
└──────────────┬──────────────────────┬──────────────────────┬──────────┘
               │                      │                      │
      Supabase Postgres + RLS   Supabase Realtime    Supabase Storage
               │
   ┌───────────┼───────────────┬──────────────────┬──────────────────┐
   Asaas           PSP Pix           API NFC-e         Agente de impresión
 (suscripción)  (pago en mesa)    (Focus NFe, etc.)   (local, ESC/POS)
```

### 3.1 Rango Cardápio
- **Página del QR**: logo, nombre, botones de reseña (Google y otros), Wi-Fi (red + contraseña con botón de copiar) y cardápio. Todo editable.
- **Cardápio**: categorías, platos con foto, descripción, precio, etiquetas (vegano, picante, sin gluten), marcar "esgotado".
- **Painel**: CRUD de cardápio, links, Wi-Fi y logo; descarga de QR en PDF para imprimir (ya lo hicimos en Mi Barrio Bar con `qrcode` + `jsPDF`).
- **Temas**: cada restaurante elige entre **Boteco**, **Tropical**, **Gala** (elegante, claro) y **Madrugada** (oscuro, para bares) desde el painel, con vista previa en vivo. Cada tema trae su propio estilo y sus animaciones (entrada, agregar al pedido, pedido enviado, chamar garçom, login). Prototipos en `disenos/`.
- **Métricas simples**: escaneos y clics en "deixar avaliação".

### 3.2 Rango Garçom (se suma a lo anterior)
| Módulo | Qué hace |
|---|---|
| **Mesa** | Pedido con adicionales y punto, Chamar Garçom, Pedir a Conta, comanda individual por nombre o CPF |
| **Garçom** | Lista de sus mesas, llamados y platos listos, con push y vibración |
| **Cozinha (KDS)** | Una pantalla por sector (cozinha, bar, sobremesa), orden de llegada, semáforo por tiempo, botón "pronto" |
| **Caixa** | Mapa de mesas por color, abrir y cerrar mesa, dividir cuenta, 10% opcional, cobro por Pix o maquininha |
| **Asignación** | Por praça o por rodízio (ver sección 5) |

---

## 4. Modelo de datos (Postgres)

Todas las tablas de negocio llevan `restaurant_id` y RLS con `is_member(restaurant_id)`.

```
restaurants        id, slug, name, logo_url, theme ('boteco'|'tropical'|'gala'|'madrugada'), plan, status, trial_ends_at,
                   review_links jsonb, wifi_ssid, wifi_password, timezone,
                   service_fee_pct (default 10), assignment_mode ('sector'|'rotation')

members            restaurant_id, user_id, role ('owner'|'manager'|'waiter'|'kitchen'|'cashier'),
                   active, on_shift
                   
-- Cardápio
categories         id, restaurant_id, name, position, station_id (default)
products           id, restaurant_id, category_id, name, description, price_cents,
                   photo_url, tags[], available, position, station_id (override), prep_minutes
modifier_groups    id, product_id, name, min, max          ("Ponto da carne", "Adicionais")
modifiers          id, group_id, name, price_cents

-- Salón
sectors            id, restaurant_id, name                 (Salão, Varanda, VIP = praças)
tables             id, restaurant_id, sector_id, number, qr_token, status
sector_waiters     sector_id, user_id                      (quién atiende cada praça hoy)
stations           id, restaurant_id, name, printer_id?    (Cozinha, Bar, Sobremesa)

-- Operación
table_sessions     id, table_id, waiter_id, opened_at, closed_at, status
                   (una "mesa abierta" de principio a fin)
tabs               id, session_id, label, cpf?             (comanda individual dentro de la mesa)
orders             id, session_id, tab_id, created_at, source ('customer'|'waiter')
order_items        id, order_id, product_id, qty, unit_price_cents, modifiers jsonb,
                   notes, station_id, status ('queued'|'preparing'|'ready'|'delivered'|'canceled'),
                   ready_at, delivered_at
service_calls      id, session_id, type ('waiter'|'bill'), waiter_id, status, created_at, resolved_at

-- Cobro
payments           id, session_id, tab_id?, method ('pix'|'card_pos'|'cash'), amount_cents,
                   service_fee_cents, provider, provider_ref, status
fiscal_docs        id, session_id, type ('nfce'), provider_ref, status, xml_url, danfe_url

-- SaaS
subscriptions      restaurant_id, provider ('asaas'), provider_customer_id, plan, status,
                   current_period_end
events             id, restaurant_id, type ('qr_scan'|'review_click'|...), created_at
```

Notas:
- Los precios se guardan en **centavos** (`integer`). Al pedir se copia el precio al `order_item`, así cambiar el cardápio no altera pedidos viejos.
- El **CPF** se guarda solo si el comensal lo pide para la nota ("CPF na nota"), por LGPD.
- El comensal **no tiene cuenta**. Al escanear recibe un `guest_token` firmado (cookie) asociado a la `table_session` y a su `tab`. Los inserts públicos van por **server actions** que validan el token, no directo a la base.

---

## 5. Lógica clave

### Asignación de garçom
Una función en Postgres (`assign_waiter(session_id)`) que corre al abrir la mesa:
1. Si `assignment_mode = 'sector'`, toma al garçom de turno en la praça de esa mesa. Si hay varios, aplica el paso 2 entre ellos.
2. Si `assignment_mode = 'rotation'`, elige al garçom `on_shift` con **menos mesas abiertas** y, si empatan, al que lleva **más tiempo sin atender**.
3. Si no hay nadie de turno, el llamado va al gerente.

Los `service_calls` y los avisos de "prato pronto" van al `waiter_id` de la sesión. Si un llamado no se atiende en X minutos, se **escala** a todos los garçons de la praça.

### Flujo de un pedido
```
Comensal envía pedido ─► server action valida token y plan
   └► inserta orders + order_items (station_id resuelto por producto/categoría)
        ├► Realtime ─► KDS del sector correspondiente (o impresora)
        └► Realtime + push ─► garçom asignado ("novo pedido mesa 5")
Cocina toca "pronto" ─► order_item.status = 'ready'
   └► push al garçom ─► retira y marca 'delivered'
```

### Pedir a conta
1. El comensal ve su consumo (por mesa o por su comanda) y elige dividir, con o sin 10%.
2. **Pix**: se genera un cobro dinámico en el PSP y se muestra el QR o el copia-e-cola; el webhook confirma el pago y se marca `payments.status = 'paid'`.
3. **Maquininha**: se crea un `service_call` tipo `bill` y el garçom lleva la máquina (fase 3). La integración directa con TEF queda para la fase 4.
4. Si todo está pagado, se emite la NFC-e (si está activada), se cierra la sesión y la mesa queda libre.

### Tiempo real
Hay un canal por restaurante, filtrado por RLS. El KDS y la caja escuchan cambios en `order_items`, `service_calls` y `table_sessions`. El garçom recibe **Web Push** además del canal, porque con el celular bloqueado el socket se corta. En iPhone eso exige instalar la PWA en la pantalla de inicio, así que hay que incluir un onboarding que lo explique.

---

## 6. Integraciones Brasil (de menor a mayor dificultad)

| Integración | Cómo | Riesgo |
|---|---|---|
| Suscripción del restaurante | Asaas: cliente, suscripción mensual, webhook de pago o atraso | Bajo |
| Pix en la mesa | PSP con API Pix (cobro dinámico + webhook). El dinero entra a la cuenta del restaurante: cada local conecta su propia cuenta / chave | Medio |
| NFC-e | API tipo Focus NFe. El restaurante sube su **certificado A1** y su **CSC**; nosotros mandamos los ítems con NCM/CFOP y la API devuelve XML + DANFE | Medio: requiere datos fiscales por producto. SAT (solo SP) está siendo reemplazado por NFC-e, así que apuntamos solo a NFC-e |
| Impresoras térmicas | Agente local (app chica en la PC del local) que escucha la cola de impresión y manda ESC/POS por red/USB | Medio |
| Maquininhas (Stone, Cielo, PagSeguro, Rede) | Cada adquirente tiene su SDK/API (Smart POS o TEF). Hay que hacerlas una por una | **Alto**: dejarlo para cuando haya clientes que lo pidan |

---

## 7. Seguridad
- RLS en todas las tablas; el rol del staff (`members.role`) define qué ve cada pantalla.
- Los comensales nunca escriben directo en la base: solo server actions con token de mesa y rate limit.
- Los tokens de PSP, el certificado A1 y el CSC se guardan **cifrados** (Supabase Vault) y nunca llegan al front.
- Se registran las acciones sensibles (cancelar ítem, aplicar descuento, cerrar mesa) en una tabla de auditoría.

---

## 8. Roadmap

| Fase | Entrega | Se puede vender como |
|---|---|---|
| **1** | Multi-tenant, auth, página del QR, cardápio, panel, PDF del QR, métricas básicas, alta y suscripción con Asaas | **Rango Cardápio** |
| **2** ✅ | Mesas con token, pedidos, comandas por nombre, Chamar Garçom, PWA del garçom con push, asignación, KDS por sector, mapa de mesas, pedir conta (cobro manual, con 10% opcional y dividir) | **Rango Garçom** (beta) |
| **3** | Pix dinámico en la mesa, dividir cuenta, 10%, cierre automático de la mesa | Rango Garçom completo |
| **4** | NFC-e, impresión térmica por sector, reportes (ventas, tiempos, comisiones por garçom) | Diferencial frente a Goomer / Anota AI |
| **5** | Integración TEF con maquininhas, según demanda | Upsell |

---

### Cómo quedó la fase 2 (diferencias con el plan)
- Adicionales y punto de la carne: por ahora van como **observación libre** por ítem ("sem cebola, ao ponto"). Los grupos de adicionales con precio quedan para más adelante.
- Sin CPF en la comanda todavía: llega con la NFC-e (fase 4).
- Escribir en las tablas del Garçom lo hace solo el servidor (clave de servicio), después de validar token de mesa o rol. RLS deja leer a los miembros (para Realtime) y no deja escribir a nadie más.
- El 10% y dividir la cuenta ya están en el cobro manual del caixa/garçom; lo que queda para la fase 3 es el **Pix dinámico** y el cierre automático al pagar.

## 9. Decisiones abiertas
1. **PSP para Pix en la mesa**: Asaas (mismo proveedor que la suscripción) o Mercado Pago (los restaurantes ya lo tienen). Recomendado: arrancar con uno solo.
2. **Precio de cada plan** en R$/mes y si hay trial gratis (sugerido: 14 días).
3. **Onboarding**: ¿el dueño se registra solo o lo damos de alta nosotros al principio? Recomendado: nosotros, en la fase 1 (venta asistida).
4. **Nombre de la carpeta de código**: `Rango/app` con Next.js, y este documento en la raíz.
