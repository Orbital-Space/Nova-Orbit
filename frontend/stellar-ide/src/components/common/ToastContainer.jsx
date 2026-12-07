import { useToast } from '../../contexts/ToastContext';

const ToastContainer = () => {
  const { toasts, dismissToast } = useToast();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-viewport" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-card toast-${toast.type}`}>
          <span className="toast-message">{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
          >
            &times;
          </button>
        </div>
      ))}

      <style jsx>{`
        .toast-viewport {
          position: fixed;
          bottom: 20px;
          right: 20px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          z-index: 3000;
          max-width: min(380px, 90vw);
        }
        .toast-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 14px;
          border-radius: 8px;
          background: var(--background-secondary, #131c3a);
          color: var(--text-primary, #f5f7ff);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-left-width: 4px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
          font-size: 13px;
        }
        .toast-success {
          border-left-color: #2ecc71;
        }
        .toast-error {
          border-left-color: #ff5252;
        }
        .toast-warning {
          border-left-color: #ff9800;
        }
        .toast-info {
          border-left-color: #40c4ff;
        }
        .toast-message {
          flex: 1;
          word-break: break-word;
        }
        .toast-close {
          background: transparent;
          color: var(--text-secondary, #9eaec7);
          font-size: 16px;
          line-height: 1;
          padding: 0 4px;
        }
        .toast-close:hover {
          color: #fff;
        }
      `}</style>
    </div>
  );
};

export default ToastContainer;
