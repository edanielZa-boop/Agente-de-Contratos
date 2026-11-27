import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { analyzeContract, MODEL } from './gemini.js';
import { prepareFile, SUPPORTED_EXTENSIONS } from './extract.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');

const app = express();
const PORT = process.env.PORT || 3001;
const MAX_MB = Number(process.env.MAX_FILE_MB || 15);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
});

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: MODEL,
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    maxFileMb: MAX_MB,
    supported: SUPPORTED_EXTENSIONS,
  });
});

app.post('/api/analyze', upload.single('file'), async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Falta la variable GEMINI_API_KEY en el servidor. Configúrala en tu archivo .env o en Railway → Variables.',
      });
    }

    let part;
    let fileName;
    if (req.file) {
      // multer entrega el nombre en latin1; lo convertimos a UTF-8 para acentos y ñ
      fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      part = await prepareFile({ ...req.file, originalname: fileName });
    } else if (req.body?.text?.trim()) {
      fileName = req.body.name || 'Texto pegado';
      part = { kind: 'text', text: req.body.text };
    } else {
      return res.status(400).json({ error: 'Envía un archivo o texto del contrato.' });
    }

    const analysis = await analyzeContract(part, fileName);
    res.json({ fileName, analysis });
  } catch (err) {
    console.error('[analyze]', err);
    const status = err.status || err.code || 500;
    res.status(typeof status === 'number' && status >= 400 && status < 600 ? status : 500).json({
      error: friendlyError(err),
    });
  }
});

// Errores de multer (archivo demasiado grande, etc.)
app.use((err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? `El archivo supera el límite de ${MAX_MB} MB.`
      : err.message;
    return res.status(413).json({ error: msg });
  }
  next(err);
});

// Archivos estáticos de React (producción)
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Agente de Contratos escuchando en el puerto ${PORT} · modelo ${MODEL}`);
});

function friendlyError(err) {
  const msg = String(err?.message || err);
  if (err?.userMessage) return err.userMessage;
  if (/free tier is not available/i.test(msg)) {
    return 'Google no permite el nivel gratuito de Gemini en el proyecto de esta clave. Crea la clave con otra cuenta de Google o activa la facturación en https://aistudio.google.com/billing.';
  }
  if (/FREE_TIER_VERIFICATION_REQUIRED|verification/i.test(msg)) {
    return 'Google pide verificar tu cuenta para usar el nivel gratuito. Entra en https://aistudio.google.com y completa la verificación.';
  }
  if (/API key not valid|API_KEY_INVALID/i.test(msg)) {
    return 'La clave de API de Gemini no es válida. Revisa GEMINI_API_KEY.';
  }
  if (/PERMISSION_DENIED|denied access/i.test(msg)) {
    return 'Google denegó el acceso a Gemini para esta clave. Revisa el estado del proyecto en https://aistudio.google.com.';
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return 'Se alcanzó el límite del nivel gratuito de Gemini. Espera un minuto e inténtalo de nuevo.';
  }
  if (/not found|404/i.test(msg) && /model/i.test(msg)) {
    return `El modelo "${MODEL}" no está disponible. Cambia GEMINI_MODEL por otro modelo del nivel gratuito.`;
  }
  if (/503|UNAVAILABLE|overloaded/i.test(msg)) {
    return 'El servicio de Gemini está saturado en este momento. Inténtalo de nuevo en unos segundos.';
  }
  return 'No se pudo analizar el contrato: ' + msg.slice(0, 300);
}
