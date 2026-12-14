# Guía de Despliegue y Publicación (Asesoría Financiera Bolivia)

Esta guía resume los pasos para llevar el proyecto a producción con **GitHub + Firebase Firestore + Vercel** y publicar nuevas versiones en un solo comando.

---

## 1. Requisitos previos y cuentas

Asegúrate de tener instalado localmente:
- **Node.js 20+** y **npm**
- **Git** (`git --version`)
- **Firebase CLI** (solo para subir reglas e índices de Firestore): `npm install -g firebase-tools`

Cuentas necesarias:
1. **GitHub** (repositorio del código y GitHub Actions CI/Release).
2. **Firebase / Google Cloud** (base de datos Cloud Firestore).
3. **Vercel** (hosting de Next.js 15).
4. **Google AI Studio** *(opcional)*: para obtener `GEMINI_API_KEY`. Sin esta clave, la app sigue funcionando con su motor determinístico local.

---

## 2. Conectar GitHub

Si el proyecto aún no tiene repositorio Git inicializado:

```bash
git init
git branch -M main
git add .
git commit -m "chore: initial commit"
```

Crea un repositorio nuevo en GitHub (sin README ni `.gitignore` para evitar conflictos) y conéctalo:

```bash
git remote add origin https://github.com/<TU_USUARIO>/<TU_REPO>.git
git push -u origin main
```

> **Nota:** Si el repositorio incluye `.github/workflows/ci.yml`, cada Pull Request o push a `main` ejecutará automáticamente `typecheck`, `lint` y `build`.

---

## 3. Configurar Firebase Firestore y reglas

En desarrollo local, si no hay credenciales de Firebase, la app guarda datos en `.data/` (JSON local). **En Vercel el sistema de archivos es de solo lectura**, por lo que en producción **debes configurar Firestore**.

1. Ve a [Firebase Console](https://console.firebase.google.com/) y crea un proyecto (o selecciona uno existente).
2. En el menú lateral, entra a **Firestore Database** → **Crear base de datos** → elige modo producción y la región más cercana (ej. `us-east1` o `southamerica-east1`).
3. En **Configuración del proyecto** (ícono de engranaje) → **Tus apps** → agrega una **App Web (`</>`)** y copia los valores de `firebaseConfig`:
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`
4. Despliega las reglas (`firestore.rules`) e índices (`firestore.indexes.json`) del repositorio usando Firebase CLI:

```bash
firebase login
firebase use --add   # selecciona tu proyecto de Firebase
firebase deploy --only firestore
```

> **Importante:** Las rutas API de Next.js usan el SDK cliente de Firebase (`src/lib/firebase.ts`). Asegúrate de que `firestore.rules` permita las operaciones requeridas por las colecciones (`chat_sessions`, `chat_messages`, `qr_orders`, `chat_insights`).

---

## 4. Configurar Vercel y variables de entorno

1. Entra a [Vercel](https://vercel.com/), haz clic en **Add New... → Project** e importa tu repositorio de GitHub.
2. Vercel detectará **Next.js** automáticamente (`npm run build`).
3. Antes o después del primer deploy, ve a **Project Settings → Environment Variables** y configura (para *Production* y *Preview*):

| Variable | Requerida en prod | Descripción |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Sí | API Key de tu Web App en Firebase |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Sí | Dominio Auth (`<proyecto>.firebaseapp.com`) |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Sí | ID del proyecto Firebase |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Sí | Bucket de Storage |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Sí | Sender ID de Firebase |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Sí | App ID de Firebase |
| `GEMINI_API_KEY` | Opcional | Clave de Google AI Studio para respuestas con Gemini |
| `NEXT_PUBLIC_APP_URL` | Recomendada | URL pública en Vercel (ej. `https://tu-app.vercel.app`) |
| `NEXT_PUBLIC_WHATSAPP_ADVISOR` | Opcional | Número de WhatsApp del asesor (formato internacional sin `+`, ej. `59170000000`) |
| `NEXT_PUBLIC_QR_IMAGE_URL` | Opcional | URL de imagen QR personalizada (por defecto apunta a `/qr-pago.png`, pero `public/qr-pago.png` no está incluido en el repo) |

4. Guarda los cambios y haz clic en **Deploy** (o **Redeploy** si agregaste variables después del primer build).

### Notas importantes de producción (MVP actual)
- **Historial TRe (`src/lib/treStore.ts`)**: actualmente guarda en `.data/tre-history.json` (efímero en Vercel; solo persiste en memoria durante la vida de la instancia hasta migrarlo a Firestore).
- **Imagen QR de pago**: si no configuras `NEXT_PUBLIC_QR_IMAGE_URL` ni agregas el archivo `public/qr-pago.png`, la imagen del QR devolverá 404.
- **Panel `/admin` sin autenticación**: `/admin`, `/api/admin` y `/api/admin/tre` no tienen login/middleware aún; protégelos antes de exponerlos a tráfico público.

---

## 5. Cómo publicar nuevas versiones en 1 comando

El proyecto incluye scripts en `package.json` que automatizan todo el flujo de release:

- **Corrección / patch** (`0.1.0` → `0.1.1`):
  ```bash
  npm run release:patch
  ```
- **Nueva funcionalidad / minor** (`0.1.0` → `0.2.0`):
  ```bash
  npm run release:minor
  ```
- **Cambio incompatible / major** (`0.1.0` → `1.0.0`):
  ```bash
  npm run release:major
  ```

### ¿Qué hace este comando?
1. Verifica que el repositorio Git esté limpio (sin cambios sin confirmar).
2. Ejecuta `npm run check` (`tsc --noEmit`, `next lint` y `next build`).
3. Incrementa la versión en `package.json` (y `package-lock.json`).
4. Crea el commit `chore(release): vX.Y.Z` y el tag anotado `vX.Y.Z`.
5. Te pregunta si deseas publicar (`git push origin main --follow-tags`), o imprime el comando exacto para hacerlo manualmente.

> **Tip:** Puedes simular un release sin modificar archivos pasando `--dry-run`:
> ```bash
> node scripts/release.mjs patch --dry-run
> ```
> Al hacer push del tag `vX.Y.Z`, Vercel desplegará la nueva versión en producción y GitHub Actions (`.github/workflows/release.yml`) generará el GitHub Release automáticamente.
