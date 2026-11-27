import path from 'node:path';
import mammoth from 'mammoth';

export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md', '.png', '.jpg', '.jpeg', '.webp'];

const IMAGE_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function userError(message, status = 400) {
  const err = new Error(message);
  err.userMessage = message;
  err.status = status;
  return err;
}

/**
 * Convierte un archivo subido en una "parte" que Gemini puede leer:
 *  - PDF e imágenes se envían como datos binarios (Gemini lee el documento, incluso escaneado).
 *  - DOCX y TXT se convierten a texto.
 */
export async function prepareFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();

  if (ext === '.pdf') {
    return { kind: 'inline', mimeType: 'application/pdf', data: file.buffer.toString('base64') };
  }

  if (IMAGE_MIME[ext]) {
    return { kind: 'inline', mimeType: IMAGE_MIME[ext], data: file.buffer.toString('base64') };
  }

  if (ext === '.docx') {
    const { value } = await mammoth.extractRawText({ buffer: file.buffer });
    if (!value.trim()) throw userError('El documento Word está vacío o no se pudo leer.');
    return { kind: 'text', text: value };
  }

  if (ext === '.txt' || ext === '.md') {
    const text = file.buffer.toString('utf8');
    if (!text.trim()) throw userError('El archivo de texto está vacío.');
    return { kind: 'text', text };
  }

  if (ext === '.doc') {
    throw userError('El formato .doc antiguo no es compatible. Guarda el archivo como .docx o PDF.');
  }

  throw userError(`Formato no compatible (${ext || 'sin extensión'}). Usa: ${SUPPORTED_EXTENSIONS.join(', ')}`);
}
