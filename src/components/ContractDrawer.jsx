import { useEffect } from 'react';
import Icon from './Icon.jsx';
import { CATEGORIES, CATEGORY_KEYS, expiryStatus, formatDate, formatSize } from '../utils.js';

export default function ContractDrawer({ contract, onClose, onCategory, onDelete }) {
  const a = contract.analysis;
  const expiry = expiryStatus(a.fechaFin);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const dates = [
    ['Firma', a.fechaFirma],
    ['Inicio', a.fechaInicio],
    ['Fin', a.fechaFin],
  ].filter(([, v]) => v);

  return (
    <div className="overlay" onClick={onClose}>
      <aside className={`drawer cat-${a.categoria}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <header className="drawer-head">
          <div>
            <span className="card-type">{a.tipoContrato || 'Contrato'}</span>
            <h2>{a.titulo || contract.fileName}</h2>
            <p className="muted file-line">
              <Icon name="file" size={13} /> {contract.fileName}
              {contract.size ? ` · ${formatSize(contract.size)}` : ''} · analizado el{' '}
              {new Date(contract.createdAt).toLocaleDateString('es')}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className="drawer-body">
          <section className="classify">
            <div className="classify-head">
              <h5>Clasificación</h5>
              <span className="muted">Confianza {a.confianza}%</span>
            </div>
            <div className="classify-options">
              {CATEGORY_KEYS.map((k) => (
                <button
                  key={k}
                  className={`classify-opt cat-${k} ${a.categoria === k ? 'on' : ''}`}
                  onClick={() => onCategory(k)}
                >
                  <Icon name={CATEGORIES[k].icon} size={16} /> {CATEGORIES[k].label}
                </button>
              ))}
            </div>
            {a.justificacion && <p className="justification">{a.justificacion}</p>}
          </section>

          {a.resumen && (
            <Block title="Resumen">
              <p>{a.resumen}</p>
            </Block>
          )}

          <div className="facts">
            {a.montoTotal && <Fact icon="coins" label="Monto" value={a.montoTotal} />}
            {a.duracion && <Fact icon="calendar" label="Duración" value={a.duracion} />}
            {dates.map(([label, v]) => (
              <Fact key={label} icon="calendar" label={label} value={formatDate(v)} />
            ))}
            {expiry && <Fact icon="alert" label="Estado" value={expiry.text} tone={expiry.tone} />}
          </div>

          {a.partes.length > 0 && (
            <Block title="Partes">
              <ul className="parties">
                {a.partes.map((p, i) => (
                  <li key={i}>
                    <span className="avatar">{p.nombre.slice(0, 1).toUpperCase()}</span>
                    <div>
                      <strong>{p.nombre}</strong>
                      <span>{p.rol}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {a.datosClave.length > 0 && (
            <Block title="Datos clave">
              <dl className="keydata">
                {a.datosClave.map((d, i) => (
                  <div key={i}>
                    <dt>{d.etiqueta}</dt>
                    <dd>{d.valor}</dd>
                  </div>
                ))}
              </dl>
            </Block>
          )}

          {a.obligaciones.length > 0 && (
            <Block title="Obligaciones principales">
              <ul className="bullets">
                {a.obligaciones.map((o, i) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
            </Block>
          )}

          {a.riesgos.length > 0 && (
            <Block title="Riesgos y alertas">
              <ul className="risks">
                {a.riesgos.map((r, i) => (
                  <li key={i} className={r.nivel}>
                    <span className={`tag ${r.nivel === 'alto' ? 'danger' : r.nivel === 'medio' ? 'warn' : 'ok'}`}>
                      {r.nivel}
                    </span>
                    <p>{r.descripcion}</p>
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {a.etiquetas.length > 0 && (
            <div className="chips">
              {a.etiquetas.map((t) => (
                <span key={t} className="chip">
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>

        <footer className="drawer-foot">
          <button
            className="btn ghost danger-text"
            onClick={() => window.confirm('¿Eliminar este contrato del listado?') && onDelete()}
          >
            <Icon name="trash" size={16} /> Eliminar
          </button>
          <button className="btn primary" onClick={onClose}>
            Listo
          </button>
        </footer>
      </aside>
    </div>
  );
}

function Block({ title, children }) {
  return (
    <section className="block">
      <h5>{title}</h5>
      {children}
    </section>
  );
}

function Fact({ icon, label, value, tone }) {
  return (
    <div className={`fact ${tone || ''}`}>
      <span className="fact-label">
        <Icon name={icon} size={13} /> {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}
