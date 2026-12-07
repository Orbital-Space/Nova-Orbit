import { useEffect } from 'react';

/**
 * Accessible modal dialog with Escape-key and backdrop dismissal.
 */
const Modal = ({ isOpen, onClose, title, children, footer, maxWidth = '520px' }) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="no-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Dialog'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="no-modal-card" style={{ maxWidth }}>
        {title && (
          <div className="no-modal-header">
            <h3>{title}</h3>
            <button
              type="button"
              className="no-modal-close"
              onClick={onClose}
              aria-label="Close dialog"
            >
              ×
            </button>
          </div>
        )}
        <div className="no-modal-body">{children}</div>
        {footer && <div className="no-modal-footer">{footer}</div>}
      </div>

      <style jsx>{`
        .no-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(8, 12, 22, 0.72);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          z-index: 1000;
        }
        .no-modal-card {
          width: 100%;
          background: var(--background-secondary, #161b26);
          border: 1px solid var(--border-color, rgba(255, 255, 255, 0.12));
          border-radius: 10px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
          overflow: hidden;
        }
        .no-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 18px;
          border-bottom: 1px solid var(--border-color, rgba(255, 255, 255, 0.08));
        }
        .no-modal-header h3 {
          margin: 0;
          font-size: 15px;
          color: var(--text-primary, #f8fafc);
        }
        .no-modal-close {
          background: transparent;
          border: none;
          color: var(--text-secondary, #94a3b8);
          font-size: 20px;
          cursor: pointer;
          line-height: 1;
        }
        .no-modal-close:hover {
          color: var(--text-primary, #f8fafc);
        }
        .no-modal-body {
          padding: 18px;
          color: var(--text-primary, #f8fafc);
        }
        .no-modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          padding: 12px 18px;
          border-top: 1px solid var(--border-color, rgba(255, 255, 255, 0.08));
        }
      `}</style>
    </div>
  );
};

export default Modal;
