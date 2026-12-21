# Rango · app (Rango Cardápio + Rango Garçom)

SaaS para restaurantes de Brasil: QR del local con cardápio digital, botón de avaliar en Google, Wi-Fi e Instagram, y un painel para que el dueño edite todo. Con el plan **Rango Garçom**, cada mesa tiene su QR: el cliente pide, chama o garçom y pide a conta; el garçom recibe avisos en el celular, la cozinha ve los pedidos en una pantalla y el caixa cobra desde el mapa del salão. La arquitectura completa está en `../ARQUITECTURA.md`.

## Cómo correrlo

```bash
npm install
npm run dev               # http://localhost:3000 (con Supabase si .env.local tiene las claves)
npm run dev:demo -- -p 3200   # siempre en modo demo, aunque haya claves (no toca la base real)
npm run build && npm run start
```

Sin claves de Supabase (o con `dev:demo`) arranca en **modo demo**: los datos se guardan en `.data/demo-db.json` (se crea solo con el restaurante de ejemplo) y las fotos subidas van a `public/uploads/`. Para empezar de cero, borrar `.data/demo-db.json`.

| Usuario demo | E-mail | Senha | Entra a |
|---|---|---|---|
| Dueño de Boteco da Vila | dono@botecodavila.com.br | rango | `/painel` |
| Garçom (praça Salão) | carla@botecodavila.com.br | rango | `/garcom` |
| Garçom (praça Varanda) | diego@botecodavila.com.br | rango | `/garcom` |
| Cozinha / bar | cozinha@botecodavila.com.br | rango | `/cozinha` |
| Caixa | caixa@botecodavila.com.br | rango | `/painel/salao` |
| Superadmin de Rango | admin@rango.app | rango | `/admin` |

Las mesas del demo se abren en `/boteco-da-vila/m/demo-mesa-1` … `demo-mesa-12`.

## Rutas

| Ruta | Qué es |
|---|---|
| `/` | Landing de Rango (PT / ES) |
| `/{slug}` | Página del QR del restaurante (ej. `/boteco-da-vila`). `?mesa=7` muestra "Mesa 7" |
| `/{slug}?tema=gala&preview=1` | Vista previa de otro tema, sin contar métricas |
| `/{slug}/m/{token}` | **Garçom**: QR de una mesa. Se puede pedir (con comanda por nombre y observación), chamar o garçom, ver el estado del pedido y pedir a conta |
| `/painel/login` | Login de todo el equipo: cada función cae en su pantalla |
| `/painel` | Visão geral: métricas y pendientes |
| `/painel/salao` | **Garçom**: mapa de mesas en vivo, chamados, detalle de mesa, cobro (Pix/cartão/dinheiro, 10%, dividir) y fechar mesa |
| `/painel/cardapio` | Categorías e ítems (fotos, precio, esgotado, orden) |
| `/painel/mesas` | **Garçom**: praças, mesas, QR de cada mesa en PDF, taxa de serviço |
| `/painel/equipe` | **Garçom**: equipo y funciones, praças de cada garçom, rodízio o por praça, telas de preparo por categoría |
| `/painel/links` | Nombre, frase, link de avaliação, Instagram y Wi-Fi |
| `/painel/aparencia` | Elegir el tema con vista previa |
| `/painel/qr` | QR en PNG, cartel en PDF y cartones por mesa (plan Cardápio) |
| `/garcom` | **Garçom**: app del garçom (PWA): chamados, pratos prontos, mesas, lançar pedido, avisos push |
| `/cozinha` | **Garçom**: pantalla de cozinha/bar (KDS): Novos → Preparando → Prontos, semáforo por tiempo, sonido |
| `/admin` | Superadmin: lista de restaurantes y alta de uno nuevo con su dueño |
| `/api/track` | Métricas públicas (escaneo, avaliar, Wi-Fi, cardápio) |
| `/api/mesa/{slug}/{token}` | API del cliente en la mesa (pedido, chamado, estado) |
| `/api/staff/live`, `/api/staff/action` | APIs del equipo (vistas en vivo y acciones, con chequeo de rol) |

## Pasar a Supabase

1. Crear el proyecto en Supabase.
2. En **SQL Editor**, correr `supabase/schema.sql` (tablas, RLS, bucket `menu`, `track_event` y, al final, todo el Rango Garçom). Si la base ya tenía la fase 1, alcanza con `supabase/fase2-garcom.sql`.
   - **Base que ya estaba en uso, pasar a la fase 5** (Pix, adicionales, caja diaria, pedido atómico): correr `supabase/fase5-mejoras.sql` **antes** de publicar la versión nueva y `supabase/fase5-cerrar-lectura.sql` **después** (cierra la lectura pública de la clave del Wi-Fi; si se corre antes, la versión vieja deja de mostrar el cardápio).
3. Opcional: correr `supabase/seed.sql` para el restaurante demo (con praças, mesas y telas). Se regenera con `npm run seed:sql`; con `SEED_SITE_URL=https://tu-dominio` las fotos apuntan a ese dominio.
4. Crear tu usuario en **Authentication** y hacerte superadmin:
   `insert into public.platform_admins (user_id) values ('<tu id>');`
5. Copiar `.env.example` a `.env.local` y completar las claves. Con eso la app deja el modo demo sola.
6. En Vercel, cargar las mismas variables y `NEXT_PUBLIC_SITE_URL` con el dominio final (va dentro de los QR impresos).
7. Avisos al celular del garçom: generar las claves con `npx web-push generate-vapid-keys` y cargarlas como `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`.

## Cómo está armado

- **Next.js 16** (App Router, Server Actions, `proxy.ts` para renovar la sesión de Supabase). Sin `cacheComponents`: el painel depende de la sesión.
- **Datos del Cardápio**: todo pasa por la interfaz `Repo` (`src/lib/db/repo.ts`) con dos implementaciones: `supabase.ts` (RLS por restaurante) y `demo.ts` (archivo JSON).
- **Rango Garçom** (`src/lib/ops/`): toda la lógica en `service.ts` (abrir mesa, asignar garçom, pedidos, chamados, cocina, cobro, configuración). Escribe por `store.ts`, que tiene dos backends (JSON del demo y Supabase con clave de servicio). Antes de escribir, siempre verifica quién pide: el token del QR para el cliente, el rol para el equipo (`staff.ts`).
- **Asignación**: al abrirse una mesa, el garçom de turno con menos mesas abiertas (rodízio) o el de la praça de la mesa. Un chamado sin respuesta en 3 minutos se avisa a todos los garçons de turno.
- **En vivo**: las pantallas del equipo consultan cada 3–4 s y, con Supabase, además escuchan Realtime (`order_items`, `service_calls`, `table_sessions`) para actualizarse al instante. El cliente en la mesa consulta cada 5 s mientras mira su pedido.
- **Avisos**: Web Push (`public/sw.js`, `lib/ops/push.ts`) al garçom de la mesa: pedido nuevo, chamado, conta pedida y prato pronto. En iPhone hay que instalar el app en la Tela de Início (el app lo explica).
- **Seguridad**: las acciones del painel toman el restaurante de la sesión (`requireRestaurant`), nunca del formulario. Cada función ve solo su parte (garçom, cozinha, caixa, gerente, dono). Las tablas del Garçom no tienen políticas de escritura: solo escribe el servidor, después de validar.
- **Temas** (`public/themes/`): un motor en JS puro (`engine.js`) + estilos base (`base.css`) + un CSS y un JS de animaciones por tema. Al cambiarlos, subir `THEME_ASSETS_VERSION` en `src/lib/themes.ts` para que los celulares no usen la copia vieja.
- **Cambio de tema o de restaurante**: recarga la página entera, porque React no saca la hoja de estilos del tema anterior.

## Pendiente

- Cobro de la suscripción con Asaas (necesita las claves de la cuenta).
- Recuperar la contraseña por e-mail (con Supabase Auth).
- Fase 3: Pix dinámico en la mesa (cobro automático con el PSP), cierre automático de la mesa al pagar.
- Fase 4: NFC-e, impresión térmica por sector, reportes de ventas y comisiones.
