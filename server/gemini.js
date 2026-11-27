import { GoogleGenAI } from '@google/genai';

// Modelo del nivel gratuito. Se puede cambiar con la variable GEMINI_MODEL.
export const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const MAX_TEXT_CHARS = 300_000;

let client;
function getClient() {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const SYSTEM_PROMPT = `Eres un abogado experto en derecho laboral, deportivo y mercantil que trabaja para un club deportivo.
Tu tarea es analizar contratos y clasificarlos en UNA de estas tres categorías:

- "jugadores": contratos de deportistas o jugadores. Incluye contratos profesionales, de formación, cesiones/préstamos,
  traspasos, renovaciones, derechos de imagen del jugador, representación o agencia de jugadores, primas y bonos deportivos.
- "administrativos": contratos del personal no deportista o de la operación interna. Incluye empleados de oficina,
  directivos, cuerpo técnico/staff (entrenadores, médicos, utileros), contratos laborales, convenios de confidencialidad
  internos, acuerdos entre socios, poderes, reglamentos y documentos corporativos.
- "proveedores": contratos con terceros que venden bienes o prestan servicios al club. Incluye compras, suministros,
  mantenimiento, arrendamientos, tecnología, seguridad, transporte, catering, patrocinios, publicidad, licencias y consultorías.

Reglas:
- Elige la categoría más adecuada aunque el documento sea ambiguo, y refleja la duda en "confianza" (0 a 100).
- Responde SIEMPRE en español, aunque el contrato esté en otro idioma.
- No inventes datos. Si un dato no aparece en el documento, usa una cadena vacía "" o una lista vacía.
- Las fechas en formato AAAA-MM-DD cuando sea posible.
- En "datosClave" incluye los datos más útiles según la categoría:
  · jugadores: posición, salario, cláusula de rescisión, bonos, derechos de imagen, club de origen/destino.
  · administrativos: puesto, área, salario, jornada, periodo de prueba, no competencia.
  · proveedores: bien o servicio, forma de pago, entregables, penalizaciones, garantías, renovación.
- En "riesgos" señala cláusulas desfavorables, vacíos legales, fechas próximas a vencer o datos faltantes.`;

const SCHEMA = {
  type: 'object',
  properties: {
    categoria: { type: 'string', enum: ['jugadores', 'administrativos', 'proveedores'] },
    confianza: { type: 'integer', minimum: 0, maximum: 100 },
    justificacion: { type: 'string', description: 'Por qué se eligió la categoría (1-2 frases).' },
    titulo: { type: 'string', description: 'Título corto y descriptivo del contrato.' },
    tipoContrato: { type: 'string', description: 'Ej.: Contrato profesional, Cesión, Prestación de servicios, Arrendamiento…' },
    resumen: { type: 'string', description: 'Resumen claro de 3 a 5 frases.' },
    partes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nombre: { type: 'string' },
          rol: { type: 'string', description: 'Ej.: Club, Jugador, Proveedor, Empleado, Representante' },
        },
        required: ['nombre', 'rol'],
      },
    },
    fechaFirma: { type: 'string' },
    fechaInicio: { type: 'string' },
    fechaFin: { type: 'string' },
    duracion: { type: 'string' },
    montoTotal: { type: 'string', description: 'Importe principal con moneda, ej.: "1.200.000 EUR anuales".' },
    datosClave: {
      type: 'array',
      items: {
        type: 'object',
        properties: { etiqueta: { type: 'string' }, valor: { type: 'string' } },
        required: ['etiqueta', 'valor'],
      },
    },
    obligaciones: { type: 'array', items: { type: 'string' } },
    riesgos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          nivel: { type: 'string', enum: ['bajo', 'medio', 'alto'] },
          descripcion: { type: 'string' },
        },
        required: ['nivel', 'descripcion'],
      },
    },
    etiquetas: { type: 'array', items: { type: 'string' }, description: '3 a 6 palabras clave.' },
  },
  required: [
    'categoria', 'confianza', 'justificacion', 'titulo', 'tipoContrato', 'resumen', 'partes',
    'fechaFirma', 'fechaInicio', 'fechaFin', 'duracion', 'montoTotal', 'datosClave',
    'obligaciones', 'riesgos', 'etiquetas',
  ],
};

export async function analyzeContract(part, fileName) {
  const parts = [{ text: `Analiza y clasifica el siguiente contrato (archivo: "${fileName}").` }];

  if (part.kind === 'inline') {
    parts.push({ inlineData: { mimeType: part.mimeType, data: part.data } });
  } else {
    let text = part.text;
    if (text.length > MAX_TEXT_CHARS) text = text.slice(0, MAX_TEXT_CHARS) + '\n[…texto recortado…]';
    parts.push({ text: `--- INICIO DEL CONTRATO ---\n${text}\n--- FIN DEL CONTRATO ---` });
  }

  const response = await withRetry(() =>
    getClient().models.generateContent({
      model: MODEL,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseJsonSchema: SCHEMA,
      },
    })
  );

  const raw = response.text;
  if (!raw) {
    const reason = response.candidates?.[0]?.finishReason || response.promptFeedback?.blockReason;
    const err = new Error(`Gemini no devolvió respuesta${reason ? ` (${reason})` : ''}.`);
    err.userMessage = err.message;
    throw err;
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('La respuesta de Gemini no es JSON válido.');
    data = JSON.parse(match[0]);
  }

  return normalize(data);
}

function normalize(d) {
  const arr = (v) => (Array.isArray(v) ? v : []);
  const str = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));
  const categoria = ['jugadores', 'administrativos', 'proveedores'].includes(d.categoria)
    ? d.categoria
    : 'administrativos';
  return {
    categoria,
    confianza: Math.max(0, Math.min(100, Math.round(Number(d.confianza) || 0))),
    justificacion: str(d.justificacion),
    titulo: str(d.titulo),
    tipoContrato: str(d.tipoContrato),
    resumen: str(d.resumen),
    partes: arr(d.partes).map((p) => ({ nombre: str(p?.nombre), rol: str(p?.rol) })).filter((p) => p.nombre),
    fechaFirma: str(d.fechaFirma),
    fechaInicio: str(d.fechaInicio),
    fechaFin: str(d.fechaFin),
    duracion: str(d.duracion),
    montoTotal: str(d.montoTotal),
    datosClave: arr(d.datosClave).map((x) => ({ etiqueta: str(x?.etiqueta), valor: str(x?.valor) })).filter((x) => x.valor),
    obligaciones: arr(d.obligaciones).map(str).filter(Boolean),
    riesgos: arr(d.riesgos)
      .map((r) => ({ nivel: ['bajo', 'medio', 'alto'].includes(r?.nivel) ? r.nivel : 'medio', descripcion: str(r?.descripcion) }))
      .filter((r) => r.descripcion),
    etiquetas: arr(d.etiquetas).map(str).filter(Boolean).slice(0, 8),
  };
}

async function withRetry(fn, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || '');
      const retriable = /429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|overloaded|500|INTERNAL/i.test(msg);
      if (!retriable || i === attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  throw lastErr;
}
