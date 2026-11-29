import { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { copyText } from '../lib/util.js';
import Icon, { hasIcon } from './Icon.jsx';

const Ctx = createContext(null);
export const useUI = () => useContext(Ctx);

/** Provides promise-based confirm() and toast(). Used for every destructive action. */
export function UIProvider({ children }) {
  const [dlg, setDlg] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const timer = useRef();
  const confirm = useCallback((message, { title = 'Please confirm', danger = true, okLabel = 'Confirm' } = {}) =>
    new Promise((resolve) => setDlg({ message, title, danger, okLabel, resolve })), []);
  const toast = useCallback((m, ms = 2600) => {
    setToastMsg(m); clearTimeout(timer.current); timer.current = setTimeout(() => setToastMsg(''), ms);
  }, []);
  const close = (v) => { dlg.resolve(v); setDlg(null); };
  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      {dlg && (
        <div className="modal-bg" role="dialog" aria-modal="true" aria-label={dlg.title}>
          <div className="modal">
            <h3>{dlg.title}</h3>
            <p style={{ whiteSpace: 'pre-wrap' }}>{dlg.message}</p>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button onClick={() => close(false)} autoFocus>Cancel</button>
              <button className={dlg.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{dlg.okLabel}</button>
            </div>
          </div>
        </div>
      )}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </Ctx.Provider>
  );
}

export function Field({ label, error, children, wide }) {
  return (
    <label className="f" style={wide ? { gridColumn: '1 / -1' } : undefined}>
      {label}
      {children}
      {error && <span className="err">{error}</span>}
    </label>
  );
}

export function TextField({ label, value, onChange, error, type = 'text', ...rest }) {
  return (
    <Field label={label} error={error}>
      <input type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} {...rest} />
    </Field>
  );
}
export function AreaField({ label, value, onChange, rows = 3, wide = true }) {
  return (
    <Field label={label} wide={wide}>
      <textarea rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
export function SelectField({ label, value, onChange, options, error }) {
  return (
    <Field label={label} error={error}>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </Field>
  );
}

export const Badge = ({ kind, children }) => <span className={`badge ${kind ? 'b-' + kind : ''}`}>{children}</span>;
export const Bar = ({ pct }) => <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>;
export const Alert = ({ kind = 'info', children }) => <div className={`alert a-${kind}`} role={kind === 'bad' ? 'alert' : undefined}>{children}</div>;

export function CopyButton({ text, label = 'Copy' }) {
  const { toast } = useUI();
  return <button type="button" onClick={async () => toast((await copyText(text)) ? 'Copied to clipboard' : 'Copy failed: select and copy manually')}>{label}</button>;
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}

export const Sample = () => <Badge kind="warn">sample</Badge>;
export const LocalNote = () => <p className="note small muted"><span aria-hidden>ⓘ</span> Records are <b>local to this browser</b> and manually entered. Nothing here is live network data.</p>;

/** Friendly empty state with an optional primary call to action (link). */
export function EmptyState({ icon = 'inbox', title, children, to, cta }) {
  return (
    <div className="empty">
      <div className="empty-ico" aria-hidden>{hasIcon(icon) ? <Icon name={icon} size={28} /> : icon}</div>
      <b>{title}</b>
      {children && <p className="muted small">{children}</p>}
      {to && cta && <Link className="btn primary" to={to}>{cta}</Link>}
    </div>
  );
}

export function List({ items }) {
  if (!items || !items.length) return <span className="muted">&mdash;</span>;
  return <ul className="tight">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}
export const Code = ({ children }) => <pre>{children}</pre>;
