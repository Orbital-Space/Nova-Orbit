const VARIANT_CLASS = {
  primary: 'no-btn-primary',
  secondary: 'no-btn-secondary',
  ghost: 'no-btn-ghost',
  danger: 'no-btn-danger',
};

const SIZE_CLASS = {
  sm: 'no-btn-sm',
  md: 'no-btn-md',
  lg: 'no-btn-lg',
};

/**
 * Reusable NovaOrbit button with variant, size, and loading states.
 */
const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) => {
  const variantClass = VARIANT_CLASS[variant] || VARIANT_CLASS.primary;
  const sizeClass = SIZE_CLASS[size] || SIZE_CLASS.md;

  return (
    <>
      <button
        type={type}
        disabled={disabled || loading}
        className={`no-btn ${variantClass} ${sizeClass} ${className}`.trim()}
        {...props}
      >
        {loading && <span className="no-btn-spinner" aria-hidden="true" />}
        <span>{children}</span>
      </button>

      <style jsx>{`
        .no-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          border-radius: 6px;
          font-weight: 500;
          cursor: pointer;
          border: 1px solid transparent;
          transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
        }
        .no-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .no-btn-sm {
          padding: 4px 10px;
          font-size: 12px;
        }
        .no-btn-md {
          padding: 7px 14px;
          font-size: 13px;
        }
        .no-btn-lg {
          padding: 10px 18px;
          font-size: 14px;
        }
        .no-btn-primary {
          background-color: var(--accent-primary, #6366f1);
          color: #ffffff;
        }
        .no-btn-primary:hover:not(:disabled) {
          background-color: var(--accent-secondary, #4f46e5);
        }
        .no-btn-secondary {
          background-color: var(--background-tertiary, #1f2430);
          color: var(--text-primary, #f1f5f9);
          border-color: var(--border-color, rgba(255, 255, 255, 0.12));
        }
        .no-btn-secondary:hover:not(:disabled) {
          background-color: var(--background-hover, rgba(255, 255, 255, 0.08));
        }
        .no-btn-ghost {
          background-color: transparent;
          color: var(--text-secondary, #94a3b8);
        }
        .no-btn-ghost:hover:not(:disabled) {
          color: var(--text-primary, #f1f5f9);
          background-color: rgba(255, 255, 255, 0.06);
        }
        .no-btn-danger {
          background-color: var(--error, #ef4444);
          color: #ffffff;
        }
        .no-btn-danger:hover:not(:disabled) {
          opacity: 0.9;
        }
        .no-btn-spinner {
          width: 12px;
          height: 12px;
          border: 2px solid currentColor;
          border-top-color: transparent;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
      `}</style>
    </>
  );
};

export default Button;
