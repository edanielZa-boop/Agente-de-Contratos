import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from './components/Icon.jsx';
import UploadZone from './components/UploadZone.jsx';
import QueueList from './components/QueueList.jsx';
import StatCards from './components/StatCards.jsx';
import ContractCard from './components/ContractCard.jsx';
import ContractDrawer from './components/ContractDrawer.jsx';
import { analyzeFile, analyzeText, getHealth } from './api.js';
import { CATEGORIES, CATEGORY_KEYS, exportCsv, loadContracts, saveContracts, uid, worstRisk } from './utils.js';

export default function App() {
  const [contracts, setContracts] = useState(loadContracts);
  const [queue, setQueue] = useState([]);
  const [health, setHealth] = useState(null);
  const [filter, setFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const [view, setView] = useState('board');
  const [selectedId, setSelectedId] = useState(null);
  const busy = useRef(false);

  useEffect(() => saveContracts(contracts), [contracts]);

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth({ ok: false }));
  }, []);

  // Cola: procesa un contrato a la vez para respetar los límites del nivel gratuito.
  useEffect(() => {
    if (busy.current) return;
    const next = queue.find((q) => q.status === 'pending');
    if (!next) return;
    busy.current = true;
    setQueue((q) => q.map((x) => (x.id === next.id ? { ...x, status: 'processing' } : x)));

    const run = next.file ? analyzeFile(next.file) : analyzeText(next.text, next.name);
    run
      .then(({ analysis }) => {
        const contract = {
          id: uid(),
          fileName: next.name,
          size: next.size,
          createdAt: Date.now(),
          analysis,
          editado: false,
        };
        setContracts((list) => [contract, ...list]);
        setQueue((q) => q.filter((x) => x.id !== next.id));
      })
      .catch((err) => {
        setQueue((q) => q.map((x) => (x.id === next.id ? { ...x, status: 'error', error: err.message } : x)));
      })
      .finally(() => {
        busy.current = false;
        setQueue((q) => [...q]); // dispara el siguiente
      });
  }, [queue]);

  const enqueueFiles = useCallback((files) => {
    const items = Array.from(files).map((file) => ({
      id: uid(),
      name: file.name,
      size: file.size,
      file,
      status: 'pending',
    }));
    setQueue((q) => [...q, ...items]);
  }, []);

  const enqueueText = useCallback((text, name) => {
    setQueue((q) => [...q, { id: uid(), name: name || 'Texto pegado', size: text.length, text, status: 'pending' }]);
  }, []);

  const retry = (id) => setQueue((q) => q.map((x) => (x.id === id ? { ...x, status: 'pending', error: null } : x)));
  const dismiss = (id) => setQueue((q) => q.filter((x) => x.id !== id));

  const updateCategory = (id, categoria) =>
    setContracts((list) =>
      list.map((c) => (c.id === id ? { ...c, editado: true, analysis: { ...c.analysis, categoria } } : c))
    );

  const remove = (id) => {
    setContracts((list) => list.filter((c) => c.id !== id));
    setSelectedId(null);
  };

  const clearAll = () => {
    if (window.confirm('¿Eliminar todos los contratos analizados de este navegador?')) setContracts([]);
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (filter !== 'todos' && c.analysis.categoria !== filter) return false;
      if (!term) return true;
      const a = c.analysis;
      const haystack = [
        c.fileName, a.titulo, a.tipoContrato, a.resumen, a.montoTotal,
        ...a.partes.map((p) => p.nombre), ...a.etiquetas,
      ].join(' ').toLowerCase();
      return haystack.includes(term);
    });
  }, [contracts, filter, search]);

  const counts = useMemo(() => {
    const out = { todos: contracts.length, riesgoAlto: 0 };
    CATEGORY_KEYS.forEach((k) => (out[k] = 0));
    contracts.forEach((c) => {
      out[c.analysis.categoria] += 1;
      if (worstRisk(c.analysis.riesgos) === 'alto') out.riesgoAlto += 1;
    });
    return out;
  }, [contracts]);

  const selected = contracts.find((c) => c.id === selectedId) || null;
  const visibleColumns = filter === 'todos' ? CATEGORY_KEYS : [filter];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Icon name="file" size={20} />
          </div>
          <div>
            <h1>Agente de Contratos</h1>
            <p>Análisis y clasificación con IA</p>
          </div>
        </div>
        <HealthPill health={health} />
      </header>

      <main className="container">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <Icon name="sparkle" size={14} /> Impulsado por Google Gemini
            </span>
            <h2>
              Ordena cada contrato en <em>jugadores</em>, <em>administrativos</em> o <em>proveedores</em>.
            </h2>
            <p>
              Sube tus documentos y el agente leerá cada uno, detectará las partes, fechas, montos y riesgos, y lo
              colocará en el grupo correcto.
            </p>
          </div>
          <UploadZone onFiles={enqueueFiles} onText={enqueueText} maxMb={health?.maxFileMb} />
        </section>

        <QueueList items={queue} onRetry={retry} onDismiss={dismiss} />

        <StatCards counts={counts} active={filter} onSelect={setFilter} />

        <section className="workspace">
          <div className="toolbar">
            <div className="tabs" role="tablist">
              {['todos', ...CATEGORY_KEYS].map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={filter === k}
                  className={`tab ${filter === k ? 'active' : ''} ${k !== 'todos' ? `cat-${k}` : ''}`}
                  onClick={() => setFilter(k)}
                >
                  {k === 'todos' ? 'Todos' : CATEGORIES[k].label}
                  <span className="tab-count">{counts[k]}</span>
                </button>
              ))}
            </div>
            <div className="toolbar-actions">
              <label className="search">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  placeholder="Buscar por nombre, parte, etiqueta…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div className="segmented" aria-label="Vista">
                <button className={view === 'board' ? 'on' : ''} onClick={() => setView('board')} title="Vista tablero">
                  <Icon name="board" size={16} />
                </button>
                <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')} title="Vista lista">
                  <Icon name="list" size={16} />
                </button>
              </div>
              <button className="btn ghost" onClick={() => exportCsv(filtered)} disabled={!filtered.length}>
                <Icon name="download" size={16} /> Exportar CSV
              </button>
              {contracts.length > 0 && (
                <button className="btn ghost danger-text" onClick={clearAll} title="Borrar todo">
                  <Icon name="trash" size={16} />
                </button>
              )}
            </div>
          </div>

          {contracts.length === 0 ? (
            <EmptyState />
          ) : view === 'board' ? (
            <div className={`board cols-${visibleColumns.length}`}>
              {visibleColumns.map((cat) => {
                const items = filtered.filter((c) => c.analysis.categoria === cat);
                return (
                  <div key={cat} className={`column cat-${cat}`}>
                    <div className="column-head">
                      <span className="column-icon">
                        <Icon name={CATEGORIES[cat].icon} size={16} />
                      </span>
                      <h3>{CATEGORIES[cat].label}</h3>
                      <span className="column-count">{items.length}</span>
                    </div>
                    <div className="column-body">
                      {items.length === 0 && <p className="column-empty">Sin contratos aquí.</p>}
                      {items.map((c) => (
                        <ContractCard key={c.id} contract={c} onOpen={() => setSelectedId(c.id)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="list">
              {filtered.length === 0 && <p className="column-empty">No hay resultados para tu búsqueda.</p>}
              {filtered.map((c) => (
                <ContractCard key={c.id} contract={c} compact onOpen={() => setSelectedId(c.id)} />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        Los resultados se guardan solo en este navegador. Revisa siempre el análisis con tu equipo legal.
      </footer>

      {selected && (
        <ContractDrawer
          contract={selected}
          onClose={() => setSelectedId(null)}
          onCategory={(cat) => updateCategory(selected.id, cat)}
          onDelete={() => remove(selected.id)}
        />
      )}
    </div>
  );
}

function HealthPill({ health }) {
  if (!health) return <span className="pill muted">Conectando…</span>;
  if (!health.ok) return <span className="pill danger">Servidor sin conexión</span>;
  if (!health.apiKeyConfigured) return <span className="pill warn">Falta GEMINI_API_KEY</span>;
  return (
    <span className="pill ok" title="Modelo de Gemini en uso">
      <span className="dot" /> {health.model}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="empty">
      <div className="empty-icons">
        {CATEGORY_KEYS.map((k) => (
          <span key={k} className={`empty-chip cat-${k}`}>
            <Icon name={CATEGORIES[k].icon} size={22} />
          </span>
        ))}
      </div>
      <h3>Aún no hay contratos</h3>
      <p>Arrastra PDF, Word, texto o fotos de contratos al área de arriba para empezar a clasificarlos.</p>
    </div>
  );
}
