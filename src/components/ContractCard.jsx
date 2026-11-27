import Icon from './Icon.jsx';
import { CATEGORIES, expiryStatus, formatDate, worstRisk } from '../utils.js';

const RISK_LABEL = { alto: 'Riesgo alto', medio: 'Riesgo medio', bajo: 'Riesgo bajo' };

export default function ContractCard({ contract, onOpen, compact = false }) {
  const a = contract.analysis;
  const risk = worstRisk(a.riesgos);
  const expiry = expiryStatus(a.fechaFin);
  const parties = a.partes.slice(0, 2).map((p) => p.nombre).join(' · ');

  return (
    <button className={`card cat-${a.categoria} ${compact ? 'compact' : ''}`} onClick={onOpen}>
      <div className="card-top">
        {compact && (
          <span className="cat-badge">
            <Icon name={CATEGORIES[a.categoria].icon} size={13} /> {CATEGORIES[a.categoria].singular}
          </span>
        )}
        <span className="card-type">{a.tipoContrato || 'Contrato'}</span>
        {risk && <span className={`risk-dot ${risk}`} title={RISK_LABEL[risk]} />}
      </div>
      <h4>{a.titulo || contract.fileName}</h4>
      {parties && (
        <p className="card-parties">
          <Icon name="users" size={13} /> {parties}
        </p>
      )}
      <div className="card-meta">
        {a.montoTotal && (
          <span>
            <Icon name="coins" size={13} /> {a.montoTotal}
          </span>
        )}
        {a.fechaFin && (
          <span>
            <Icon name="calendar" size={13} /> {formatDate(a.fechaFin)}
          </span>
        )}
        {expiry && <span className={`tag ${expiry.tone}`}>{expiry.text}</span>}
      </div>
      <div className="confidence" title={`Confianza de la clasificación: ${a.confianza}%`}>
        <span className="confidence-bar">
          <span style={{ width: `${a.confianza}%` }} />
        </span>
        <span className="confidence-num">{a.confianza}%</span>
        {contract.editado && <span className="tag neutral">Editado</span>}
      </div>
    </button>
  );
}
