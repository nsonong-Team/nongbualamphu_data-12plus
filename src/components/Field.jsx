/** Labelled form field. Defined at module level so inputs keep focus across re-renders. */
export default function Field({ label, error, help, required, className = '', children }) {
  return (
    <label className={`field ${className} ${error ? 'invalid' : ''}`}>
      <span>{label}{required && <b className="req"> *</b>}</span>
      {children}
      {error ? <span className="err">{error}</span> : help ? <span className="help">{help}</span> : null}
    </label>
  );
}
