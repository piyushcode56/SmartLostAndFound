// Small building blocks used on many pages.
import { ChevronLeft, ChevronRight, Inbox, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export const formatDate = (value) => (value ? new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const Badge = ({ value }) => <span className={`badge badge-${String(value).split(' ').pop().toLowerCase()}`}>{value}</span>;

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="page-header">
    <div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    <div className="actions">{children}</div>
  </div>
);

export const Field = ({ label, children, wide }) => (
  <label className={`field${wide ? ' wide' : ''}`}>
    <span>{label}</span>
    {children}
  </label>
);

export const Empty = ({ text }) => (
  <div className="empty">
    <Inbox size={36} />
    <p>{text}</p>
  </div>
);

// Shows a spinner or an error until the data is there
export function Loader({ state, children }) {
  if (state.error) return <div className="alert">{state.error} <button className="btn small ghost" onClick={state.reload}>Retry</button></div>;
  if (!state.data) return <div className="spinner" aria-label="Loading" />;
  return children(state.data);
}

export function Pagination({ data, onPage }) {
  if (!data || data.pages <= 1) return null;
  return (
    <div className="pagination">
      <button className="btn ghost small" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}><ChevronLeft size={16} /> Previous</button>
      <span>Page {data.page} of {data.pages} · {data.total} total</span>
      <button className="btn ghost small" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>Next <ChevronRight size={16} /></button>
    </div>
  );
}

export const Tabs = ({ options, value, onChange }) => (
  <div className="tabs">
    {options.map(([key, label]) => (
      <button key={key} className={key === value ? 'active' : ''} onClick={() => onChange(key)}>{label}</button>
    ))}
  </div>
);

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Asks for a note before approving or rejecting
export function NoteModal({ title, required, confirmLabel = 'Confirm', danger, onClose, onSubmit }) {
  const [note, setNote] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (await onSubmit(note)) onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label={required ? 'Reason (required)' : 'Note (optional)'}>
          <textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} required={required} minLength={required ? 3 : 0} maxLength="500" autoFocus />
        </Field>
        <div className="actions end">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className={`btn${danger ? ' danger' : ''}`}>{confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}
