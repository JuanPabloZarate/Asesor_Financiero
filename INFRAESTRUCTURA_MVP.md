# Infraestructura recomendada para el MVP: Asesoría Financiera Express (Bolivia)

Este documento compara las dos opciones principales de despliegue y persistencia para lanzar el MVP de **Diagnóstico Express de Cuota + Cobro QR** con **costo $0 inicial**, baja latencia en Bolivia y escalabilidad hacia el Data Flywheel descrito en `PLAN_DE_ACCION.md`.

---

## 1. Comparativa: GitHub + Vercel + Firebase vs. GitHub + Vercel + Supabase

| Criterio | GitHub + Vercel + Firebase (Firestore) | GitHub + Vercel + Supabase (PostgreSQL) |
| :--- | :--- | :--- |
| **Velocidad de arranque (MVP)** | **Muy rápida.** Sin migraciones SQL iniciales; colecciones NoSQL (`chat_sessions`, `chat_messages`, `qr_orders`, `chat_insights`) listas al instante. | **Rápida.** Requiere crear las 5 tablas SQL y configurar políticas RLS o `service_role`. |
| **Analítica y Data Flywheel (UTM, drop-off, objeciones)** | Básica en Firestore (consultas simples por índice; agregaciones complejas requieren exportar o calcular en API). | **Superior.** SQL nativo (`GROUP BY utm_campaign`, funnel por `drop_off_node`, filtros JSONB en `options_shown`). |
| **Tiempo real (Validación QR en vivo)** | **Excelente.** `onSnapshot` permite actualizar el chat del cliente al instante cuando el admin aprueba el QR. | **Muy buena.** Supabase Realtime escucha cambios en `qr_orders` sobre Postgres. |
| **Almacenamiento de comprobantes QR** | Firebase Storage integrado (capa gratuita generosa). | Supabase Storage integrado (1 GB gratis). |
| **Capa gratuita (Free Tier)** | Vercel Hobby ($0) + Firebase Spark ($0: 50k lecturas/día, 20k escrituras/día, 1 GB). | Vercel Hobby ($0) + Supabase Free ($0: 500 MB Postgres, 50k MAUs; **pausa el proyecto tras 7 días sin tráfico**). |
| **Riesgo operativo en MVP** | **Bajo.** Firestore no se "duerme" por inactividad. | **Medio en Free Tier.** Si pausan la DB por 7 días sin visitas, hay que reactivarla manualmente o pasar a Pro ($25/mes). |

---

## 2. Recomendación para este MVP

### Ruta recomendada: **Arrancar hoy con GitHub + Vercel + Firebase (Firestore)** y migrar/replicar a **Supabase** en Fase 3-4 si el volumen de analítica SQL crece

**¿Por qué?**
1. **Cero fricción operativa:** Este repositorio ya incluye `src/lib/firebase.ts` y `src/lib/db.ts` listos para funcionar con Firestore apenas cargues tus variables `NEXT_PUBLIC_FIREBASE_*` (y en local funciona sin configuración usando `.data/mvp-store.json`).
2. **Sin pausas por inactividad:** En la etapa de validación inicial con campañas pequeñas en Bolivia, Firestore Spark no hiberna el proyecto si hay días con poco tráfico.
3. **Listo para tiempo real:** El panel `/admin` y la validación QR (`pending` -> `awaiting_validation` -> `approved`) funcionan de inmediato con baja latencia.
4. **Camino limpio a PostgreSQL/Supabase:** Toda la persistencia está encapsulada en `src/lib/db.ts`. Si en Fase 4 necesitas queries SQL avanzadas para el motor de Ads, solo reemplazas la implementación interna de `src/lib/db.ts` sin tocar la UI ni el `chatEngine`.

> **Nota:** Si ya tienes experiencia previa con SQL y planeas tráfico diario constante desde el día 1, **GitHub + Vercel + Supabase** sigue siendo la mejor opción a largo plazo para el esquema relacional de 5 tablas de `PLAN_DE_ACCION.md`.

---

## 3. Guía paso a paso para poner el MVP en producción (GitHub + Vercel + Firebase)

### Paso 1: Subir el proyecto a GitHub
1. Crea un repositorio privado en GitHub (ej. `asesoria-financiera-bolivia-mvp`).
2. Verifica que `.gitignore` excluya `.env*` y `.data/`.
3. Sube el código:
   ```bash
   git init
   git add .
   git commit -m "feat: MVP Asesoria Financiera Express Bolivia"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/asesoria-financiera-bolivia-mvp.git
   git push -u origin main
   ```

### Paso 2: Crear el proyecto en Firebase (Firestore)
1. Ingresa a [Firebase Console](https://console.firebase.google.com/) y crea un proyecto (ej. `asesoria-cuotas-bo`).
2. Ve a **Compilación → Firestore Database → Crear base de datos**.
   - Elige ubicación cercana (ej. `southamerica-east1` São Paulo o `us-central1`).
   - Inicia en **modo de prueba** para validar el MVP (luego restringe reglas de escritura solo al backend o reglas por sesión).
3. Ve a **Configuración del proyecto (engranaje) → Tus apps → Web (`</>`)**, registra la app y copia los valores de `firebaseConfig`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
4. *(Opcional pero recomendado)* En Firestore, crea los índices compuestos si ves un enlace de error en consola al consultar `chat_sessions` (`anonymous_id` + `updated_at`), `chat_messages` (`session_id` + `created_at`) y `qr_orders` (`session_id` + `created_at`). Firebase te da el link directo de 1 clic para crearlos.

### Paso 3: Obtener API Key de Gemini (Opcional)
1. Ingresa a [Google AI Studio](https://aistudio.google.com/) y genera una `GEMINI_API_KEY`.
2. Si aún no la configuras, el sistema **no falla**: `src/lib/chatEngine.ts` usa automáticamente su motor determinístico con `src/data/knowledgeBase.ts` ($0 costo de tokens).

### Paso 4: Desplegar en Vercel
1. Entra a [Vercel](https://vercel.com/) e importa tu repositorio de GitHub.
2. En **Environment Variables**, pega las variables de `.env.example`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
   - `GEMINI_API_KEY` (opcional)
   - `NEXT_PUBLIC_WHATSAPP_ADVISOR` (tu número en formato `5917XXXXXXX`)
3. Haz clic en **Deploy**.
4. Verifica las rutas en producción:
   - `/` (Landing + Diagnóstico Gratuito + Chat Widget)
   - `/admin` (Panel de validación QR + métricas de embudo)
   - `/api/chat`, `/api/orders`, `/api/admin`

### Paso 5: Checklist de seguridad antes de pautar Ads
- [ ] Reemplazar el QR de ejemplo por el QR oficial de tu cuenta bancaria en Bolivia (BNB, Mercantil Santa Cruz, Unión, BCP, Bisa, etc.).
- [ ] Proteger `/admin` y `/api/admin` con autenticación básica o middleware antes de tráfico público masivo.
- [ ] Configurar reglas de seguridad en Firestore (no dejar modo prueba abierto indefinidamente).
- [ ] Probar flujo completo en móvil: Ad con `?utm_source=meta&utm_campaign=cuota_vivienda` → Diagnóstico → Chat → `ORD-XXXX` → "Ya pagué" → Aprobar en `/admin`.
