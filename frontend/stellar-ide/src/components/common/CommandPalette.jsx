import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext';
import { useFileSystem } from '../../contexts/FileSystemContext';
import { useBlockchain } from '../../contexts/BlockchainContext';
import { useEditor } from '../../contexts/EditorContext';
import { compileProject, runProjectTests } from '../../services/compiler';

const CommandPalette = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { activeProject } = useFileSystem();
  const { network, changeNetwork } = useBlockchain();
  const { setDiagnostics } = useEditor();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [actionStatus, setActionStatus] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setActionStatus(null);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const commands = useMemo(() => {
    const items = [
      {
        id: 'nav-editor',
        category: 'Navigate',
        label: 'Go to IDE Editor',
        shortcut: 'G E',
        run: () => navigate('/'),
      },
      {
        id: 'nav-backend',
        category: 'Navigate',
        label: 'Go to Backend Project Workspace',
        shortcut: 'G B',
        run: () => navigate(`/backend-code/${activeProject || ''}`),
      },
      {
        id: 'nav-accounts',
        category: 'Navigate',
        label: 'Go to Accounts & Keypairs',
        shortcut: 'G A',
        run: () => navigate('/accounts'),
      },
      {
        id: 'nav-deploy',
        category: 'Navigate',
        label: 'Go to Contract Deployer',
        shortcut: 'G D',
        run: () => navigate('/deploy'),
      },
      {
        id: 'nav-interact',
        category: 'Navigate',
        label: 'Go to Contract Interaction',
        shortcut: 'G I',
        run: () => navigate('/interact'),
      },
      {
        id: 'nav-explorer',
        category: 'Navigate',
        label: 'Go to Blockchain Explorer',
        shortcut: 'G X',
        run: () => navigate('/explorer'),
      },
      {
        id: 'nav-transactions',
        category: 'Navigate',
        label: 'Go to Transaction Builder',
        shortcut: 'G T',
        run: () => navigate('/transactions'),
      },
      {
        id: 'net-testnet',
        category: 'Network',
        label: `Switch Network: Testnet${network === 'testnet' ? ' (active)' : ''}`,
        run: () => changeNetwork('testnet'),
      },
      {
        id: 'net-futurenet',
        category: 'Network',
        label: `Switch Network: Futurenet${network === 'futurenet' ? ' (active)' : ''}`,
        run: () => changeNetwork('futurenet'),
      },
      {
        id: 'net-mainnet',
        category: 'Network',
        label: `Switch Network: Mainnet${network === 'mainnet' ? ' (active)' : ''}`,
        run: () => changeNetwork('mainnet'),
      },
      {
        id: 'net-local',
        category: 'Network',
        label: `Switch Network: Local Network${network === 'local' ? ' (active)' : ''}`,
        run: () => changeNetwork('local'),
      },
      {
        id: 'theme-toggle',
        category: 'Appearance',
        label: `Toggle Color Theme (current: ${theme})`,
        run: () => toggleTheme(),
      },
    ];

    if (activeProject) {
      items.push(
        {
          id: 'proj-compile',
          category: 'Soroban',
          label: `Compile Active Project (${activeProject})`,
          keepOpen: true,
          run: async () => {
            setActionStatus(`Compiling ${activeProject}...`);
            try {
              const res = await compileProject(activeProject);
              if (setDiagnostics) {
                setDiagnostics(res.diagnostics || []);
              }
              setActionStatus(`Compiled ${activeProject} successfully.`);
            } catch (err) {
              const payload = err.payload || {};
              if (setDiagnostics && Array.isArray(payload.diagnostics)) {
                setDiagnostics(payload.diagnostics);
              }
              setActionStatus(`Compile failed: ${err.message}`);
            }
          },
        },
        {
          id: 'proj-test',
          category: 'Soroban',
          label: `Run Cargo Tests (${activeProject})`,
          keepOpen: true,
          run: async () => {
            setActionStatus(`Running cargo test for ${activeProject}...`);
            try {
              const res = await runProjectTests(activeProject);
              const s = res.summary || {};
              setActionStatus(
                `Tests finished: ${s.passed ?? 0} passed, ${s.failed ?? 0} failed.`
              );
            } catch (err) {
              setActionStatus(`Tests failed: ${err.message}`);
            }
          },
        }
      );
    }

    return items;
  }, [activeProject, changeNetwork, navigate, network, setDiagnostics, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const executeCommand = async (cmd) => {
    if (!cmd) return;
    await cmd.run();
    if (!cmd.keepOpen) {
      onClose();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeCommand(filtered[selectedIndex]);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="cmd-overlay" onClick={onClose}>
      <div
        className="cmd-dialog"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-label="Command Palette"
      >
        <div className="cmd-input-row">
          <span className="cmd-prefix">&gt;</span>
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, route, or network..."
          />
          <kbd className="cmd-esc">ESC</kbd>
        </div>

        {actionStatus && <div className="cmd-status">{actionStatus}</div>}

        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div className="cmd-empty">No matching commands found.</div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                className={`cmd-item ${idx === selectedIndex ? 'selected' : ''}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => executeCommand(cmd)}
              >
                <span className="cmd-badge">{cmd.category}</span>
                <span className="cmd-label">{cmd.label}</span>
                {cmd.shortcut && <span className="cmd-shortcut">{cmd.shortcut}</span>}
              </button>
            ))
          )}
        </div>
      </div>

      <style jsx>{`
        .cmd-overlay {
          position: fixed;
          inset: 0;
          background: rgba(5, 8, 20, 0.72);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: flex-start;
          justify-content: center;
          padding-top: 10vh;
          z-index: 2500;
        }
        .cmd-dialog {
          width: min(620px, 92vw);
          background: var(--background-secondary, #111936);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 10px;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
          overflow: hidden;
        }
        .cmd-input-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        .cmd-prefix {
          color: var(--space-bright-blue, #40c4ff);
          font-family: monospace;
          font-weight: 700;
        }
        .cmd-input {
          flex: 1;
          background: transparent;
          border: none;
          outline: none;
          color: var(--text-primary, #fff);
          font-size: 14px;
        }
        .cmd-esc {
          font-size: 10px;
          padding: 2px 6px;
          border-radius: 4px;
          background: rgba(255, 255, 255, 0.08);
          color: var(--text-secondary, #9eaec7);
        }
        .cmd-status {
          padding: 8px 16px;
          font-size: 12px;
          background: rgba(30, 136, 229, 0.15);
          color: var(--space-bright-blue, #40c4ff);
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }
        .cmd-list {
          max-height: 360px;
          overflow-y: auto;
          padding: 6px;
        }
        .cmd-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 6px;
          background: transparent;
          color: var(--text-primary, #e6eefc);
          text-align: left;
          font-size: 13px;
        }
        .cmd-item.selected {
          background: rgba(30, 136, 229, 0.22);
        }
        .cmd-badge {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          padding: 2px 6px;
          border-radius: 4px;
          background: rgba(255, 255, 255, 0.08);
          color: var(--text-secondary, #9eaec7);
          min-width: 76px;
          text-align: center;
        }
        .cmd-label {
          flex: 1;
        }
        .cmd-shortcut {
          font-family: monospace;
          font-size: 11px;
          color: var(--text-secondary, #9eaec7);
        }
        .cmd-empty {
          padding: 18px;
          text-align: center;
          font-size: 13px;
          color: var(--text-secondary, #9eaec7);
        }
      `}</style>
    </div>
  );
};

export default CommandPalette;
