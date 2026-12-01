/** Google Material Symbols (Outlined). Decorative unless a label is given. */
export default function Icon({ name, size = 20, label, className = '' }) {
  return (
    <span
      className={`ms ${className}`}
      style={{ fontSize: size }}
      aria-hidden={label ? undefined : 'true'}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {name}
    </span>
  );
}
