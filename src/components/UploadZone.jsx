import { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { ACCEPT } from '../utils.js';

export default function UploadZone({ onFiles, onText, maxMb = 15 }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState('file');
  const [text, setText] = useState('');
  const [name, setName] = useState('');

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) onFiles(e.dataTransfer.files);
  };

  const submitText = (e) => {
    e.preventDefault();
    if (text.trim().length < 40) return;
    onText(text, name.trim());
    setText('');
    setName('');
  };

  return (
    <div className="upload-card">
      <div className="segmented wide">
        <button className={mode === 'file' ? 'on' : ''} onClick={() => setMode('file')}>
          <Icon name="upload" size={16} /> Subir archivos
        </button>
        <button className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>
          <Icon name="text" size={16} /> Pegar texto
        </button>
      </div>

      {mode === 'file' ? (
        <div
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        >
          <div className="dropzone-icon">
            <Icon name="upload" size={26} />
          </div>
          <strong>Arrastra tus contratos aquí</strong>
          <span>o haz clic para seleccionarlos</span>
          <div className="formats">
            {['PDF', 'DOCX', 'TXT', 'JPG', 'PNG'].map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
          <small>Hasta {maxMb} MB por archivo · puedes subir varios a la vez</small>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT}
            hidden
            onChange={(e) => {
              if (e.target.files?.length) onFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      ) : (
        <form className="paste" onSubmit={submitText}>
          <input
            className="field"
            placeholder="Nombre del contrato (opcional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className="field"
            rows={7}
            placeholder="Pega aquí el texto completo del contrato…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn primary" type="submit" disabled={text.trim().length < 40}>
            <Icon name="sparkle" size={16} /> Analizar texto
          </button>
        </form>
      )}
    </div>
  );
}
