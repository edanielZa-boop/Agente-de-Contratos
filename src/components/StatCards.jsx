import Icon from './Icon.jsx';
import { CATEGORIES, CATEGORY_KEYS } from '../utils.js';

export default function StatCards({ counts, active, onSelect }) {
  const total = counts.todos || 0;
  return (
    <section className="stats">
      <button className={`stat total ${active === 'todos' ? 'active' : ''}`} onClick={() => onSelect('todos')}>
        <span className="stat-label">Total analizados</span>
        <span className="stat-value">{total}</span>
        <span className="stat-foot">
          {counts.riesgoAlto > 0 ? (
            <>
              <Icon name="alert" size={13} /> {counts.riesgoAlto} con riesgo alto
            </>
          ) : (
            'Sin riesgos altos'
          )}
        </span>
      </button>
      {CATEGORY_KEYS.map((k) => {
        const n = counts[k] || 0;
        const pct = total ? Math.round((n / total) * 100) : 0;
        return (
          <button
            key={k}
            className={`stat cat-${k} ${active === k ? 'active' : ''}`}
            onClick={() => onSelect(active === k ? 'todos' : k)}
          >
            <span className="stat-top">
              <span className="stat-icon">
                <Icon name={CATEGORIES[k].icon} size={18} />
              </span>
              <span className="stat-label">{CATEGORIES[k].label}</span>
            </span>
            <span className="stat-value">{n}</span>
            <span className="bar">
              <span style={{ width: `${pct}%` }} />
            </span>
            <span className="stat-foot">{CATEGORIES[k].hint}</span>
          </button>
        );
      })}
    </section>
  );
}
