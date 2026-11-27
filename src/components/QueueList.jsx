import Icon from './Icon.jsx';
import { formatSize } from '../utils.js';

export default function QueueList({ items, onRetry, onDismiss }) {
  if (!items.length) return null;
  const pending = items.filter((i) => i.status !== 'error').length;

  return (
    <section className="queue">
      <div className="queue-head">
        <h3>Análisis en curso</h3>
        {pending > 0 && <span className="muted">{pending} en cola · se procesan uno a uno</span>}
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.id} className={`queue-item ${item.status}`}>
            <span className="queue-icon">
              {item.status === 'processing' ? <span className="spinner" /> : item.status === 'error' ? <Icon name="alert" size={16} /> : <Icon name="file" size={16} />}
            </span>
            <div className="queue-info">
              <strong title={item.name}>{item.name}</strong>
              <span>
                {item.status === 'processing' && 'Leyendo y clasificando…'}
                {item.status === 'pending' && `En espera${item.file ? ` · ${formatSize(item.size)}` : ''}`}
                {item.status === 'error' && item.error}
              </span>
            </div>
            {item.status === 'processing' && <div className="progress"><span /></div>}
            {item.status === 'error' && (
              <div className="queue-actions">
                <button className="btn small ghost" onClick={() => onRetry(item.id)}>
                  <Icon name="refresh" size={14} /> Reintentar
                </button>
                <button className="icon-btn" onClick={() => onDismiss(item.id)} aria-label="Descartar">
                  <Icon name="close" size={14} />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
