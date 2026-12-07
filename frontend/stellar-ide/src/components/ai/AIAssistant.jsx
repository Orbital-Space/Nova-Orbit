import { useState, useEffect } from 'react';
import { useEditor } from '../../contexts/EditorContext';
import { askAgent, auditContract, generateTests, checkAgentHealth } from '../../services/aiService';

const AIAssistant = ({ isOpen = true, onClose }) => {
  const { activeFile, openFiles, updateFileContent } = useEditor();
  const [activeTab, setActiveTab] = useState('chat');
  const [prompt, setPrompt] = useState('');
  const [requestType, setRequestType] = useState('assistance');
  const [messages, setMessages] = useState([]);
  const [auditReport, setAuditReport] = useState(null);
  const [generatedTests, setGeneratedTests] = useState('');
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const currentFile = openFiles.find((f) => f.path === activeFile);
  const currentCode = currentFile?.content || '';

  useEffect(() => {
    if (!isOpen) return;
    checkAgentHealth().then(setHealth);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const userPrompt = prompt.trim();
    setMessages((prev) => [...prev, { role: 'user', text: userPrompt }]);
    setPrompt('');
    setLoading(true);
    setError(null);
    try {
      const res = await askAgent({
        query: userPrompt,
        code: currentCode,
        mode: requestType,
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply || 'No response received.', source: res.source },
      ]);
    } catch (err) {
      setError(err.message || 'Agent request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRunAudit = async () => {
    if (!currentCode.trim()) {
      setError('Open a Rust contract file first to audit.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await auditContract({ code: currentCode });
      setAuditReport(res);
    } catch (err) {
      setError(err.message || 'Security audit failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateTests = async () => {
    if (!currentCode.trim()) {
      setError('Open a Rust contract file first to generate tests.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await generateTests({ code: currentCode });
      setGeneratedTests(res.tests || '');
    } catch (err) {
      setError(err.message || 'Test generation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAppendTestsToEditor = () => {
    if (!currentFile || !generatedTests.trim()) return;
    const separator = currentCode.endsWith('\n') ? '\n' : '\n\n';
    updateFileContent(currentFile.path, `${currentCode}${separator}${generatedTests}`);
  };

  return (
    <aside className="no-ai-drawer" aria-label="NovaOrbit AI Studio">
      <div className="ai-drawer-header">
        <div className="ai-title">
          <span>✦ NovaOrbit AI Studio</span>
          <span className={`ai-badge ${health?.available ? 'online' : 'offline'}`}>
            {health?.available ? (health.llm_configured ? 'LLM Live' : 'Offline Advisor') : 'Unavailable'}
          </span>
        </div>
        {onClose && (
          <button type="button" className="ai-close" onClick={onClose} aria-label="Close AI Studio">
            ×
          </button>
        )}
      </div>

      <div className="ai-tabs" role="tablist">
        {[
          { id: 'chat', label: 'Chat' },
          { id: 'audit', label: 'Security Audit' },
          { id: 'tests', label: 'Generate Tests' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`ai-tab ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="ai-error">{error}</div>}

      <div className="ai-body">
        {activeTab === 'chat' && (
          <div className="ai-chat-panel">
            <div className="ai-mode-row">
              <label htmlFor="ai-mode">Mode:</label>
              <select
                id="ai-mode"
                value={requestType}
                onChange={(e) => setRequestType(e.target.value)}
              >
                <option value="assistance">Assistance</option>
                <option value="generation">Code Generation</option>
                <option value="debugging">Debugging</option>
                <option value="optimization">Optimization</option>
                <option value="explanation">Explain Contract</option>
              </select>
            </div>

            <div className="ai-messages">
              {messages.length === 0 ? (
                <div className="ai-empty">
                  Ask NovaOrbit AI about Soroban storage, authorization checks, or contract logic.
                  {currentFile && <div className="ai-ctx">Context: {currentFile.path}</div>}
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div key={idx} className={`ai-msg ${msg.role}`}>
                    <div className="ai-msg-role">{msg.role === 'user' ? 'You' : 'NovaOrbit AI'}</div>
                    <pre className="ai-msg-text">{msg.text}</pre>
                  </div>
                ))
              )}
            </div>

            <form className="ai-input-form" onSubmit={handleSendChat}>
              <textarea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about your active Soroban contract..."
                disabled={loading}
              />
              <button type="submit" disabled={loading || !prompt.trim()}>
                {loading ? 'Thinking...' : 'Send Prompt'}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="ai-tool-panel">
            <button type="button" className="ai-action-btn" onClick={handleRunAudit} disabled={loading}>
              {loading ? 'Auditing...' : '🛡 Run Soroban Security Audit'}
            </button>
            {auditReport && (
              <div className="ai-audit-results">
                <div className="audit-score">
                  Security Score: <strong>{auditReport.score ?? '--'}/100</strong>
                </div>
                <p className="audit-summary">{auditReport.summary}</p>
                {(auditReport.findings || []).map((finding, i) => (
                  <div key={i} className={`audit-finding sev-${finding.severity}`}>
                    <div className="finding-head">
                      <span>[{String(finding.severity).toUpperCase()}]</span>
                      <span>{finding.rule}</span>
                      <span>line {finding.line}</span>
                    </div>
                    <div className="finding-msg">{finding.message}</div>
                    {finding.recommendation && (
                      <div className="finding-rec">Tip: {finding.recommendation}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'tests' && (
          <div className="ai-tool-panel">
            <div className="ai-btn-row">
              <button type="button" className="ai-action-btn" onClick={handleGenerateTests} disabled={loading}>
                {loading ? 'Generating...' : '🧪 Generate #[cfg(test)]'}
              </button>
              {generatedTests && currentFile && (
                <button type="button" className="ai-secondary-btn" onClick={handleAppendTestsToEditor}>
                  + Append to {currentFile.path.split('/').pop()}
                </button>
              )}
            </div>
            {generatedTests && <pre className="ai-code-preview">{generatedTests}</pre>}
          </div>
        )}
      </div>

      <style jsx>{`
        .no-ai-drawer {
          width: 340px;
          min-width: 280px;
          display: flex;
          flex-direction: column;
          background: var(--background-secondary, #131926);
          border-left: 1px solid rgba(255, 255, 255, 0.08);
          height: 100%;
        }
        .ai-drawer-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .ai-title {
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 600;
          font-size: 13px;
          color: var(--text-primary, #f8fafc);
        }
        .ai-badge {
          font-size: 10px;
          padding: 2px 6px;
          border-radius: 999px;
        }
        .ai-badge.online {
          background: rgba(16, 185, 129, 0.2);
          color: #6ee7b7;
        }
        .ai-badge.offline {
          background: rgba(239, 68, 68, 0.2);
          color: #fca5a5;
        }
        .ai-close {
          background: transparent;
          border: none;
          color: var(--text-secondary, #94a3b8);
          font-size: 18px;
          cursor: pointer;
        }
        .ai-tabs {
          display: flex;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .ai-tab {
          flex: 1;
          padding: 8px 6px;
          font-size: 12px;
          border: none;
          background: transparent;
          color: var(--text-secondary, #94a3b8);
          border-bottom: 2px solid transparent;
          cursor: pointer;
        }
        .ai-tab.active {
          color: var(--accent-primary, #818cf8);
          border-bottom-color: var(--accent-primary, #818cf8);
        }
        .ai-error {
          margin: 8px 12px 0;
          padding: 8px;
          border-radius: 5px;
          background: rgba(239, 68, 68, 0.16);
          color: #fca5a5;
          font-size: 12px;
        }
        .ai-body {
          flex: 1;
          overflow-y: auto;
          padding: 12px;
          display: flex;
          flex-direction: column;
        }
        .ai-chat-panel {
          display: flex;
          flex-direction: column;
          flex: 1;
          gap: 10px;
        }
        .ai-mode-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 12px;
          color: var(--text-secondary, #94a3b8);
        }
        .ai-mode-row select {
          background: var(--background-tertiary, #0f172a);
          color: var(--text-primary, #f8fafc);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 4px;
          padding: 4px 8px;
          font-size: 12px;
        }
        .ai-messages {
          flex: 1;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .ai-empty {
          color: var(--text-secondary, #94a3b8);
          font-size: 12px;
          line-height: 1.5;
        }
        .ai-ctx {
          margin-top: 6px;
          color: #a5b4fc;
        }
        .ai-msg {
          padding: 8px 10px;
          border-radius: 6px;
          background: rgba(255, 255, 255, 0.04);
        }
        .ai-msg.user {
          background: rgba(99, 102, 241, 0.15);
        }
        .ai-msg-role {
          font-size: 10px;
          font-weight: 600;
          color: var(--text-secondary, #94a3b8);
          margin-bottom: 4px;
        }
        .ai-msg-text {
          margin: 0;
          white-space: pre-wrap;
          word-break: break-word;
          font-size: 12px;
          color: var(--text-primary, #f8fafc);
          font-family: inherit;
        }
        .ai-input-form {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .ai-input-form textarea {
          resize: vertical;
          padding: 8px;
          border-radius: 6px;
          background: var(--background-tertiary, #0f172a);
          color: var(--text-primary, #f8fafc);
          border: 1px solid rgba(255, 255, 255, 0.12);
          font-size: 12px;
        }
        .ai-input-form button,
        .ai-action-btn {
          padding: 7px 12px;
          border-radius: 6px;
          border: none;
          background: var(--accent-primary, #6366f1);
          color: #ffffff;
          font-size: 12px;
          cursor: pointer;
        }
        .ai-secondary-btn {
          padding: 7px 10px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.15);
          background: transparent;
          color: var(--text-primary, #f8fafc);
          font-size: 12px;
          cursor: pointer;
        }
        .ai-tool-panel {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .ai-btn-row {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }
        .audit-score {
          font-size: 14px;
          margin-bottom: 4px;
          color: var(--text-primary, #f8fafc);
        }
        .audit-summary {
          font-size: 12px;
          color: var(--text-secondary, #94a3b8);
          margin: 0 0 8px 0;
        }
        .audit-finding {
          padding: 8px;
          border-radius: 6px;
          background: rgba(255, 255, 255, 0.04);
          border-left: 3px solid #fbbf24;
          margin-bottom: 6px;
          font-size: 12px;
        }
        .audit-finding.sev-high {
          border-left-color: #ef4444;
        }
        .finding-head {
          display: flex;
          gap: 8px;
          font-weight: 600;
          margin-bottom: 3px;
        }
        .finding-rec {
          margin-top: 4px;
          color: #93c5fd;
        }
        .ai-code-preview {
          margin: 0;
          padding: 10px;
          border-radius: 6px;
          background: #0b1120;
          color: #e2e8f0;
          font-size: 11px;
          overflow-x: auto;
          white-space: pre-wrap;
        }
      `}</style>
    </aside>
  );
};

export default AIAssistant;
