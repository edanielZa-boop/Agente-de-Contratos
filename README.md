# Agente de Contratos

Herramienta en **React** que analiza contratos con **Google Gemini (nivel gratuito)** y los clasifica en tres grupos:

| Grupo | Incluye |
|---|---|
| **Jugadores** | Contratos profesionales, de formación, cesiones, traspasos, renovaciones, derechos de imagen, representación |
| **Administrativos** | Personal de oficina, directivos, cuerpo técnico/staff, documentos corporativos |
| **Proveedores** | Servicios, suministros, mantenimiento, arrendamientos, patrocinios, tecnología |

De cada contrato extrae: título, tipo, partes, fechas (firma, inicio, fin), duración, monto, datos clave según el grupo, obligaciones, riesgos y etiquetas. Puedes reclasificar a mano, buscar, filtrar y exportar a CSV.

**Formatos:** PDF (también escaneados), DOCX, TXT, imágenes JPG/PNG/WEBP, o texto pegado.

## Estructura

```
server/          API Express (guarda la clave de Gemini fuera del navegador)
  index.js       Rutas /api/analyze y /api/health + sirve la app compilada
  gemini.js      Prompt, esquema JSON y llamada a Gemini
  extract.js     Lectura de PDF, DOCX, TXT e imágenes
src/             Interfaz React (Vite)
railway.json     Configuración de despliegue en Railway
```

## 1. Obtener la clave de API gratuita

1. Entra en <https://aistudio.google.com/apikey> con tu cuenta de Google.
2. Pulsa **Create API key** y copia la clave.

> **Importante:** en el nivel gratuito, Google puede usar el contenido enviado para mejorar sus productos. Si tus contratos son confidenciales, valora activar facturación (nivel de pago) en Google AI Studio.

## 2. Ejecutar en tu computadora

Requiere Node.js 22 o superior.

```powershell
npm install
copy .env.example .env      # luego edita .env y pega tu GEMINI_API_KEY
npm run dev
```

Abre <http://localhost:5173>.

Para probar la versión de producción:

```powershell
npm run build
npm start                   # http://localhost:3001
```

## 3. Subir a Railway

1. Sube esta carpeta a un repositorio de GitHub (el `.gitignore` ya excluye `.env` y `node_modules`).
2. En <https://railway.com> → **New Project** → **Deploy from GitHub repo** y elige el repositorio.
3. En el servicio, ve a **Variables** y agrega:
   - `GEMINI_API_KEY` = tu clave
   - (opcional) `GEMINI_MODEL` = `gemini-3.5-flash-lite`
4. En **Settings → Networking**, pulsa **Generate Domain** para obtener la URL pública.

Railway lee `railway.json`: compila con `npm run build`, arranca con `npm start` y comprueba la salud en `/api/health`. El puerto lo asigna Railway automáticamente con `PORT`.

## Notas

- Los contratos se procesan **uno a uno** para respetar los límites del nivel gratuito; si Gemini responde con límite alcanzado, el servidor reintenta automáticamente y, si persiste, puedes pulsar **Reintentar**.
- Los resultados se guardan en el navegador (localStorage). Los archivos no se almacenan en el servidor: se leen en memoria y se envían a Gemini.
- Puedes cambiar de modelo sin tocar código con la variable `GEMINI_MODEL` (por ejemplo `gemini-3.6-flash` o `gemini-3.8-flash`, que también están en el nivel gratuito).
- La app no tiene inicio de sesión: cualquiera con la URL de Railway puede usarla y consumir tu cuota. Si la vas a compartir públicamente, conviene añadir una contraseña.
