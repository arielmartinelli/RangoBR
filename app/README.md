# Rango · app (fase 1: Rango Cardápio)

SaaS para restaurantes de Brasil: QR del local con cardápio digital, botón de avaliar en Google, Wi-Fi e Instagram, y un painel para que el dueño edite todo. La arquitectura completa está en `../ARQUITECTURA.md`.

## Cómo correrlo

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm run start
```

Sin claves de Supabase arranca en **modo demo**: los datos se guardan en `.data/demo-db.json` (se crea solo con el restaurante de ejemplo) y las fotos subidas van a `public/uploads/`. Para empezar de cero, borrar la carpeta `.data`.

| Usuario demo | E-mail | Senha |
|---|---|---|
| Dueño de Boteco da Vila | dono@botecodavila.com.br | rango |
| Superadmin de Rango | admin@rango.app | rango |

## Rutas

| Ruta | Qué es |
|---|---|
| `/` | Landing de Rango |
| `/{slug}` | Página del QR del restaurante (ej. `/boteco-da-vila`). `?mesa=7` muestra "Mesa 7" |
| `/{slug}?tema=gala&preview=1` | Vista previa de otro tema, sin contar métricas |
| `/painel/login` | Login del painel |
| `/painel` | Visão geral: métricas y pendientes |
| `/painel/cardapio` | Categorías e ítems (fotos, precio, esgotado, orden) |
| `/painel/links` | Nombre, frase, link de avaliação, Instagram y Wi-Fi |
| `/painel/aparencia` | Elegir el tema con vista previa |
| `/painel/qr` | QR en PNG, cartel en PDF y cartones por mesa |
| `/admin` | Superadmin: lista de restaurantes y alta de uno nuevo con su dueño |
| `/api/track` | Métricas públicas (escaneo, avaliar, Wi-Fi, cardápio) |

## Pasar a Supabase

1. Crear el proyecto en Supabase.
2. En **SQL Editor**, correr `supabase/schema.sql` (tablas, RLS, bucket `menu` y la función `track_event`).
3. Opcional: correr `supabase/seed.sql` para el restaurante demo. Se regenera con `npm run seed:sql`; con `SEED_SITE_URL=https://tu-dominio` las fotos apuntan a ese dominio.
4. Crear tu usuario en **Authentication** y hacerte superadmin:
   `insert into public.platform_admins (user_id) values ('<tu id>');`
5. Copiar `.env.example` a `.env.local` y completar las claves. Con eso la app deja el modo demo sola.
6. En Vercel, cargar las mismas variables y `NEXT_PUBLIC_SITE_URL` con el dominio final (va dentro de los QR impresos).

## Cómo está armado

- **Next.js 16** (App Router, Server Actions, `proxy.ts` para renovar la sesión de Supabase). Sin `cacheComponents`: el painel depende de la sesión.
- **Datos**: todo pasa por la interfaz `Repo` (`src/lib/db/repo.ts`) con dos implementaciones: `supabase.ts` (RLS por restaurante) y `demo.ts` (archivo JSON).
- **Seguridad**: las acciones del painel toman el restaurante de la sesión (`requireRestaurant`), nunca del formulario. En Supabase, además, lo cuidan las políticas RLS.
- **Temas** (`public/themes/`): un motor en JS puro (`engine.js`) + estilos base (`base.css`) + un CSS y un JS de animaciones por tema. Salen de los prototipos de `../disenos/`. Al cambiarlos, subir `THEME_ASSETS_VERSION` en `src/lib/themes.ts` para que los celulares no usen la copia vieja.
- **Cambio de tema o de restaurante**: recarga la página entera, porque React no saca la hoja de estilos del tema anterior.
- **Plan Garçom**: el motor ya tiene pedido, comanda y chamar garçom, apagados hasta la fase 2 (`ordersEnabled`).

## Pendiente

- Cobro de la suscripción con Asaas (necesita las claves de la cuenta).
- Recuperar la contraseña por e-mail (con Supabase Auth).
- Fase 2: pedidos en la mesa, garçons, cocina y caja.
