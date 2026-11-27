export const CATEGORIES = {
  jugadores: { label: 'Jugadores', singular: 'Jugador', icon: 'player', hint: 'Profesionales, cesiones, traspasos, imagen' },
  administrativos: { label: 'Administrativos', singular: 'Administrativo', icon: 'briefcase', hint: 'Personal, staff técnico, corporativos' },
  proveedores: { label: 'Proveedores', singular: 'Proveedor', icon: 'truck', hint: 'Servicios, suministros, patrocinios' },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const ACCEPT = '.pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp';

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function formatDate(value) {
  if (!value) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Días hasta la fecha de fin (negativo = vencido). null si no hay fecha válida. */
export function daysUntil(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!m) return null;
  const end = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((end - today) / 86400000);
}

export function expiryStatus(value) {
  const days = daysUntil(value);
  if (days === null) return null;
  if (days < 0) return { tone: 'danger', text: 'Vencido' };
  if (days <= 90) return { tone: 'warn', text: `Vence en ${days} d` };
  return { tone: 'ok', text: 'Vigente' };
}

export function worstRisk(riesgos = []) {
  if (riesgos.some((r) => r.nivel === 'alto')) return 'alto';
  if (riesgos.some((r) => r.nivel === 'medio')) return 'medio';
  if (riesgos.length) return 'bajo';
  return null;
}

export function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function exportCsv(contracts) {
  const headers = [
    'Archivo', 'Categoría', 'Confianza', 'Título', 'Tipo', 'Partes', 'Fecha firma', 'Inicio', 'Fin',
    'Duración', 'Monto', 'Riesgo máximo', 'Resumen', 'Etiquetas', 'Analizado',
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
  const rows = contracts.map((c) => {
    const a = c.analysis;
    return [
      c.fileName, CATEGORIES[a.categoria]?.label, `${a.confianza}%`, a.titulo, a.tipoContrato,
      a.partes.map((p) => `${p.nombre} (${p.rol})`).join('; '), a.fechaFirma, a.fechaInicio, a.fechaFin,
      a.duracion, a.montoTotal, worstRisk(a.riesgos) || '', a.resumen, a.etiquetas.join(', '),
      new Date(c.createdAt).toLocaleString('es'),
    ].map(esc).join(',');
  });
  const csv = '﻿' + [headers.map(esc).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `contratos-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STORAGE_KEY = 'agente-contratos:v1';

export function loadContracts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveContracts(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}
