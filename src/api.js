async function parse(res) {
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* respuesta sin JSON */
  }
  if (!res.ok) throw new Error(body?.error || `Error ${res.status} del servidor.`);
  return body;
}

export async function getHealth() {
  const res = await fetch('/api/health');
  return parse(res);
}

export async function analyzeFile(file) {
  const form = new FormData();
  form.append('file', file, file.name);
  const res = await fetch('/api/analyze', { method: 'POST', body: form });
  return parse(res);
}

export async function analyzeText(text, name) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, name }),
  });
  return parse(res);
}
