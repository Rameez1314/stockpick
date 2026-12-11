// Success / error message box. Errors are announced to screen readers.
export default function Notice({ type = 'success', children, onClose }) {
  if (!children) return null;
  return (
    <div className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onClose && (
        <button type="button" className="notice-close" onClick={onClose} aria-label="Dismiss message">
          ×
        </button>
      )}
    </div>
  );
}
