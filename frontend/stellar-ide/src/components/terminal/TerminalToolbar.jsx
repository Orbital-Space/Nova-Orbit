/**
 * Header toolbar for NovaOrbit Terminal tabs, quick build/test triggers, and controls.
 */
const TerminalToolbar = ({
  tabs = [],
  activeTab,
  onSelectTab,
  onClear,
  onRunCompile,
  onRunTests,
  onClose,
  problemCount = 0,
  isBusy = false,
}) => {
  return (
    <div className="no-term-toolbar">
      <div className="no-term-tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`no-term-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => onSelectTab?.(tab.id)}
          >
            <span>{tab.label}</span>
            {tab.id === 'problems' && problemCount > 0 && (
              <span className="problem-badge">{problemCount}</span>
            )}
          </button>
        ))}
      </div>

      <div className="no-term-actions">
        {onRunCompile && (
          <button
            type="button"
            className="no-term-btn"
            onClick={onRunCompile}
            disabled={isBusy}
            title="Build active Soroban contract"
          >
            ⚙ Compile
          </button>
        )}
        {onRunTests && (
          <button
            type="button"
            className="no-term-btn"
            onClick={onRunTests}
            disabled={isBusy}
            title="Run cargo test"
          >
            🧪 Test
          </button>
        )}
        <button type="button" className="no-term-btn" onClick={onClear} title="Clear terminal">
          🗑 Clear
        </button>
        {onClose && (
          <button type="button" className="no-term-btn close" onClick={onClose} title="Hide terminal">
            ×
          </button>
        )}
      </div>

      <style jsx>{`
        .no-term-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: var(--background-tertiary, #111827);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          padding: 0 10px;
          height: 34px;
        }
        .no-term-tabs {
          display: flex;
          align-items: center;
          gap: 2px;
        }
        .no-term-tab {
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          color: var(--text-secondary, #94a3b8);
          padding: 6px 12px;
          font-size: 12px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .no-term-tab.active {
          color: var(--text-primary, #f8fafc);
          border-bottom-color: var(--accent-primary, #6366f1);
        }
        .problem-badge {
          background: rgba(239, 68, 68, 0.25);
          color: #fca5a5;
          font-size: 10px;
          border-radius: 999px;
          padding: 1px 6px;
        }
        .no-term-actions {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .no-term-btn {
          background: rgba(255, 255, 255, 0.05);
          color: var(--text-secondary, #cbd5e1);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 4px;
          padding: 3px 8px;
          font-size: 11px;
          cursor: pointer;
        }
        .no-term-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.12);
          color: var(--text-primary, #ffffff);
        }
        .no-term-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};

export default TerminalToolbar;
