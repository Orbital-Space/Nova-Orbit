import { useBlockchain } from '../../contexts/BlockchainContext';
import { useFileSystem } from '../../contexts/FileSystemContext';
import { useEditor } from '../../contexts/EditorContext';

const Footer = () => {
  const { network, activeAccount, accounts } = useBlockchain();
  const { activeProject } = useFileSystem();
  const { activeFile, openFiles } = useEditor();

  const currentFile = openFiles.find((f) => f.path === activeFile);
  const activeAccountObj = accounts?.find((a) => a.publicKey === activeAccount);

  return (
    <footer className="ide-footer">
      <div className="footer-left">
        <span className="footer-item brand-pill">✦ NovaOrbit v1.0</span>
        <span className={`footer-item network-pill network-${network}`}>
          ● {network.toUpperCase()}
        </span>
        {activeProject && (
          <span className="footer-item" title="Active Project">
            📦 {activeProject}
          </span>
        )}
        {currentFile && (
          <span className="footer-item" title={currentFile.path}>
            {currentFile.path}
            {currentFile.isDirty ? ' •' : ''}
          </span>
        )}
      </div>

      <div className="footer-right">
        {currentFile?.language && (
          <span className="footer-item language-pill">
            {currentFile.language.toUpperCase()}
          </span>
        )}
        {activeAccountObj && (
          <span className="footer-item" title={activeAccountObj.publicKey}>
            🔑 {activeAccountObj.name}
          </span>
        )}
        <span className="footer-item shortcut-hint">Ctrl+S Save • Ctrl+K Palette</span>
      </div>

      <style jsx>{`
        .ide-footer {
          height: 26px;
          background-color: var(--background-tertiary);
          border-top: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 12px;
          font-size: 11px;
          color: var(--text-secondary);
          user-select: none;
          z-index: 20;
        }

        .footer-left,
        .footer-right {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .footer-item {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          white-space: nowrap;
        }

        .brand-pill {
          color: var(--accent-primary);
          font-weight: 600;
        }

        .network-pill {
          font-weight: 600;
        }

        .network-testnet {
          color: var(--space-orange);
        }

        .network-mainnet {
          color: var(--success);
        }

        .network-futurenet,
        .network-local {
          color: var(--space-purple);
        }

        .language-pill {
          padding: 1px 6px;
          border-radius: 3px;
          background-color: rgba(56, 189, 248, 0.12);
          color: var(--accent-primary);
          font-weight: 600;
        }

        .shortcut-hint {
          opacity: 0.75;
        }
      `}</style>
    </footer>
  );
};

export default Footer;
