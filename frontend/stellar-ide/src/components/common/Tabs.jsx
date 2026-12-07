/**
 * Controlled tab strip for IDE panels and inspectors.
 */
const Tabs = ({ tabs = [], activeTab, onChange, className = '' }) => {
  return (
    <>
      <div className={`no-tabs ${className}`.trim()} role="tablist">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={tab.disabled}
              className={`no-tab ${isActive ? 'active' : ''}`}
              onClick={() => onChange?.(tab.id)}
            >
              {tab.icon && <span className="no-tab-icon">{tab.icon}</span>}
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="no-tab-badge">{tab.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      <style jsx>{`
        .no-tabs {
          display: flex;
          align-items: center;
          gap: 4px;
          border-bottom: 1px solid var(--border-color, rgba(255, 255, 255, 0.08));
          padding: 0 8px;
        }
        .no-tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 12px;
          font-size: 12px;
          font-weight: 500;
          color: var(--text-secondary, #94a3b8);
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          cursor: pointer;
          transition: color 0.15s ease, border-color 0.15s ease;
        }
        .no-tab:hover:not(:disabled) {
          color: var(--text-primary, #f8fafc);
        }
        .no-tab.active {
          color: var(--accent-primary, #6366f1);
          border-bottom-color: var(--accent-primary, #6366f1);
        }
        .no-tab:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .no-tab-badge {
          background: rgba(99, 102, 241, 0.2);
          color: var(--accent-primary, #a5b4fc);
          border-radius: 999px;
          padding: 1px 6px;
          font-size: 10px;
        }
      `}</style>
    </>
  );
};

export default Tabs;
