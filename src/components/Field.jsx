import { useId } from 'react';

/**
 * Labelled form field. Defined at module level so inputs keep focus across re-renders.
 * Pass a render function as children to get the label id, e.g. for a Combobox (which must not sit inside <label>).
 */
export default function Field({ label, error, help, required, className = '', children }) {
  const id = useId();
  const custom = typeof children === 'function';
  const Tag = custom ? 'div' : 'label';
  return (
    <Tag className={`field ${className} ${error ? 'invalid' : ''}`}>
      <span id={id}>{label}{required && <b className="req"> *</b>}</span>
      {custom ? children(id) : children}
      {error ? <span className="err">{error}</span> : help ? <span className="help">{help}</span> : null}
    </Tag>
  );
}
