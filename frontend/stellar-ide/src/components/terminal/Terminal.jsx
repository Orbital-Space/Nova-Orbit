import { useState, useRef, useEffect } from 'react';
import TerminalToolbar from './TerminalToolbar';
import { useFileSystem } from '../../contexts/FileSystemContext';
import { useBlockchain } from '../../contexts/BlockchainContext';
import { useEditor } from '../../contexts/EditorContext';
import { useCompiler } from '../../hooks/useCompiler';
import { checkBackendHealth } from '../../services/compiler';
import { APP_NAME, APP_VERSION } from '../../utils/constants';
import { formatBytes } from '../../utils/formatters';

const TABS = [
  { id: 'console', label: 'Console' },
  { id: 'output', label: 'Output' },
  { id: 'problems', label: 'Problems' },
];

const Terminal = ({ onClose }) => {
  const { activeProject, projects } = useFileSystem();
  const { network, accounts, deployContract } = useBlockchain();
  const { diagnostics, setDiagnostics, clearDiagnostics } = useEditor();
  const { isCompiling, isTesting, compile, runTests, lastOutput } = useCompiler();

  const [activeTab, setActiveTab] = useState('console');
  const [logs, setLogs] = useState([
    { type: 'info', content: `✦ ${APP_NAME} v${APP_VERSION} Terminal Ready`, timestamp: new Date() },
    { type: 'info', content: 'Type "help" for real Soroban & workspace commands', timestamp: new Date() },
  ]);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const appendLog = (type, content) => {
    setLogs((prev) => [...prev, { type, content, timestamp: new Date() }]);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, activeTab]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleCompile = async (targetName = activeProject) => {
    if (!targetName) {
      appendLog('error', 'No active project selected. Open or create a project first.');
      return;
    }
    appendLog('info', `⚙ Compiling project "${targetName}"...`);
    try {
      const res = await compile(targetName);
      setDiagnostics(res.diagnostics || []);
      appendLog(
        'success',
        `✓ Build succeeded: ${res.wasmFile} (${formatBytes(res.wasmSizeBytes || 0)})`
      );
    } catch (err) {
      const parsed = err.payload?.diagnostics || [];
      setDiagnostics(parsed);
      appendLog('error', `✗ Compilation failed: ${err.message}`);
      if (parsed.length > 0) setActiveTab('problems');
    }
  };

  const handleTest = async (targetName = activeProject) => {
    if (!targetName) {
      appendLog('error', 'No active project selected.');
      return;
    }
    appendLog('info', `🧪 Running cargo test for "${targetName}"...`);
    try {
      const res = await runTests(targetName);
      clearDiagnostics();
      appendLog(
        'success',
        `✓ Tests passed: ${res.summary?.passed ?? 0} passed, ${res.summary?.failed ?? 0} failed`
      );
      setActiveTab('output');
    } catch (err) {
      const parsed = err.payload?.diagnostics || [];
      setDiagnostics(parsed);
      appendLog('error', `✗ Tests failed: ${err.message}`);
      setActiveTab('output');
    }
  };

  const processCommand = async (rawCommand) => {
    const trimmed = rawCommand.trim();
    const [cmd, ...rest] = trimmed.split(/\s+/);
    const arg = rest.join(' ');

    switch (cmd.toLowerCase()) {
      case 'help':
        appendLog(
          'result',
          [
            'Available commands:',
            '  help             Display available commands',
            '  compile [name]   Build & optimize Soroban WASM contract',
            '  test [name]      Execute cargo test suite',
            '  deploy [name]    Deploy compiled WASM contract to active network',
            '  health           Check Express backend and Cargo/Stellar CLI status',
            '  projects         List workspace projects',
            '  accounts         List configured Stellar accounts',
            '  history          Show command history',
            '  version          Show NovaOrbit version',
            '  clear            Clear terminal console',
            '  exit             Close terminal panel',
          ].join('\n')
        );
        break;

      case 'clear':
        setLogs([]);
        break;

      case 'version':
        appendLog('result', `${APP_NAME} IDE v${APP_VERSION} (network: ${network})`);
        break;

      case 'projects':
        appendLog(
          'result',
          projects.length ? `Projects: ${projects.join(', ')}` : 'No projects found.'
        );
        break;

      case 'accounts':
        appendLog(
          'result',
          accounts.length
            ? accounts.map((a) => `${a.name} (${a.network}): ${a.publicKey}`).join('\n')
            : 'No accounts configured.'
        );
        break;

      case 'history':
        appendLog(
          'result',
          cmdHistory.length
            ? cmdHistory.map((item, i) => `  ${i + 1}  ${item}`).join('\n')
            : 'Command history is empty.'
        );
        break;

      case 'health': {
        const health = await checkBackendHealth();
        if (health.success) {
          appendLog(
            'success',
            `Backend OK | cargo: ${health.toolchains?.cargo?.version || 'missing'} | stellar: ${health.toolchains?.stellar?.version || 'missing'}`
          );
        } else {
          appendLog('error', `Backend offline: ${health.error}`);
        }
        break;
      }

      case 'compile':
        await handleCompile(arg || activeProject);
        break;

      case 'test':
        await handleTest(arg || activeProject);
        break;

      case 'deploy': {
        const target = arg || activeProject;
        if (!target) {
          appendLog('error', 'No active project selected.');
          break;
        }
        appendLog('info', `🚀 Deploying "${target}" to ${network}...`);
        try {
          const res = await deployContract(target);
          appendLog('success', `✓ Deployed Contract ID: ${res.contractId}`);
        } catch (err) {
          appendLog('error', `✗ Deployment failed: ${err.message}`);
        }
        break;
      }

      case 'exit':
        onClose?.();
        break;

      default:
        appendLog('error', `Unknown command: "${cmd}". Type "help" for available commands.`);
        break;
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const command = input.trim();
    appendLog('command', command);
    setCmdHistory((prev) => [...prev, command]);
    setHistoryIdx(-1);
    setInput('');
    processCommand(command);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = historyIdx === -1 ? cmdHistory.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx === -1) return;
      if (historyIdx >= cmdHistory.length - 1) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    }
  };

  const formatTimestamp = (date) =>
    date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className="terminal">
      <TerminalToolbar
        tabs={TABS}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onClear={() => setLogs([])}
        onRunCompile={() => handleCompile(activeProject)}
        onRunTests={() => handleTest(activeProject)}
        onClose={onClose}
        problemCount={diagnostics.length}
        isBusy={isCompiling || isTesting}
      />

      <div className="terminal-content" ref={scrollRef}>
        {activeTab === 'console' &&
          logs.map((log, index) => (
            <div key={index} className={`log-entry log-${log.type}`}>
              <span className="log-timestamp">{formatTimestamp(log.timestamp)}</span>
              <span className="log-content">
                {log.type === 'command' && <span className="prompt">$ </span>}
                {log.content}
              </span>
            </div>
          ))}

        {activeTab === 'output' && (
          <pre className="raw-output">
            {lastOutput || 'Run "compile" or "test" to inspect compiler output.'}
          </pre>
        )}

        {activeTab === 'problems' &&
          (diagnostics.length === 0 ? (
            <div className="empty-problems">No compiler problems detected.</div>
          ) : (
            <div className="problems-list">
              {diagnostics.map((d, idx) => (
                <div key={idx} className={`problem-item sev-${d.severity}`}>
                  <span className="problem-badge">{d.severity.toUpperCase()}</span>
                  <span className="problem-loc">
                    {d.file ? `${d.file}:${d.line}:${d.column}` : `line ${d.line}`}
                  </span>
                  <span className="problem-msg">{d.message}</span>
                </div>
              ))}
            </div>
          ))}
      </div>

      <form className="terminal-input-container" onSubmit={handleSubmit}>
        <span className="prompt">$</span>
        <input
          type="text"
          ref={inputRef}
          className="terminal-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a command (compile, test, deploy, health, help)..."
        />
      </form>

      <style jsx>{`
        .terminal {
          display: flex;
          flex-direction: column;
          height: 100%;
          font-family: 'JetBrains Mono', 'Fira Code', monospace;
          font-size: 13px;
          background: var(--background-primary, #0b1120);
        }
        .terminal-content {
          flex: 1;
          overflow-y: auto;
          padding: 10px 14px;
        }
        .log-entry {
          display: flex;
          gap: 10px;
          margin-bottom: 4px;
          line-height: 1.45;
        }
        .log-timestamp {
          color: var(--text-tertiary, #64748b);
          font-size: 11px;
          flex-shrink: 0;
        }
        .log-content {
          white-space: pre-wrap;
          word-break: break-word;
          color: var(--text-primary, #e2e8f0);
        }
        .log-success .log-content {
          color: #4ade80;
        }
        .log-error .log-content {
          color: #f87171;
        }
        .log-info .log-content {
          color: #60a5fa;
        }
        .log-result .log-content {
          color: #cbd5e1;
        }
        .raw-output {
          margin: 0;
          white-space: pre-wrap;
          color: #cbd5e1;
          font-size: 12px;
        }
        .empty-problems {
          color: var(--text-secondary, #94a3b8);
          padding: 8px 0;
        }
        .problem-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 5px 8px;
          border-radius: 4px;
          margin-bottom: 4px;
          background: rgba(255, 255, 255, 0.03);
        }
        .problem-item.sev-error .problem-badge {
          color: #f87171;
          font-weight: 600;
        }
        .problem-item.sev-warning .problem-badge {
          color: #fbbf24;
          font-weight: 600;
        }
        .problem-loc {
          color: #93c5fd;
          font-size: 12px;
        }
        .problem-msg {
          color: var(--text-primary, #e2e8f0);
        }
        .terminal-input-container {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 14px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          background: var(--background-secondary, #111827);
        }
        .prompt {
          color: var(--accent-primary, #818cf8);
          font-weight: 600;
        }
        .terminal-input {
          flex: 1;
          background: transparent;
          border: none;
          outline: none;
          color: var(--text-primary, #f8fafc);
          font-family: inherit;
          font-size: 13px;
        }
      `}</style>
    </div>
  );
};

export default Terminal;
