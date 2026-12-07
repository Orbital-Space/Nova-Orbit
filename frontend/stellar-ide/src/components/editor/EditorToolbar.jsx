import { useState } from 'react';
import { useEditor } from '../../contexts/EditorContext';
import { useFileSystem } from '../../contexts/FileSystemContext';

/**
 * Compact toolbar above the code editor for quick file actions, formatting, and AI triggers.
 */
const EditorToolbar = ({ onRunTests, onOpenAI, onCopyCode, isTesting = false }) => {
  const {
    activeFile,
    openFiles,
    saveCurrentFile,
    undoEdit,
    redoEdit,
    editorSettings,
    updateEditorSettings,
  } = useEditor();
  const { activeProject } = useFileSystem();
  const [copied, setCopied] = useState(false);

  const currentFile = openFiles.find((f) => f.path === activeFile);

  const handleCopy = async () => {
    if (!currentFile) return;
    try {
      await navigator.clipboard.writeText(currentFile.content || '');
      setCopied(true);
      onCopyCode?.();
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure in unsupported contexts
    }
  };

  if (!currentFile) return null;

  return (
    <div className="no-editor-toolbar">
      <div className="toolbar-group">
        <span className="file-crumb" title={currentFile.path}>
          {activeProject ? `${activeProject} / ` : ''}
          <strong>{currentFile.path}</strong>
          {currentFile.isDirty && <span className="dirty-dot" title="Unsaved changes" />}
        </span>
      </div>

      <div className="toolbar-group actions">
        <button
          type="button"
          className="tb-btn"
          onClick={() => saveCurrentFile()}
          title="Save file (Ctrl+S)"
        >
          💾 Save
        </button>
        <button type="button" className="tb-btn" onClick={() => undoEdit()} title="Undo (Ctrl+Z)">
          ↶ Undo
        </button>
        <button type="button" className="tb-btn" onClick={() => redoEdit()} title="Redo (Ctrl+Y)">
          ↷ Redo
        </button>
        <button type="button" className="tb-btn" onClick={handleCopy} title="Copy buffer">
          {copied ? '✓ Copied' : '📋 Copy'}
        </button>
        {onRunTests && (
          <button
            type="button"
            className="tb-btn accent"
            onClick={onRunTests}
            disabled={isTesting}
            title="Run cargo test"
          >
            {isTesting ? '⏳ Testing...' : '🧪 Run Tests'}
          </button>
        )}
        {onOpenAI && (
          <button
            type="button"
            className="tb-btn ai"
            onClick={onOpenAI}
            title="Open NovaOrbit AI Studio"
          >
            ✦ AI Studio
          </button>
        )}
        <select
          className="font-select"
          value={editorSettings.fontSize}
          onChange={(e) => updateEditorSettings({ fontSize: Number(e.target.value) })}
          title="Editor font size"
          aria-label="Editor font size"
        >
          {[12, 13, 14, 16, 18].map((size) => (
            <option key={size} value={size}>
              {size}px
            </option>
          ))}
        </select>
      </div>

      <style jsx>{`
        .no-editor-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 5px 12px;
          background: var(--background-secondary, #161b26);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          font-size: 12px;
          flex-wrap: wrap;
        }
        .toolbar-group {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .file-crumb {
          color: var(--text-secondary, #94a3b8);
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .file-crumb strong {
          color: var(--text-primary, #f8fafc);
          font-weight: 500;
        }
        .dirty-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--space-orange, #f59e0b);
          display: inline-block;
        }
        .tb-btn {
          background: rgba(255, 255, 255, 0.05);
          color: var(--text-primary, #e2e8f0);
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 5px;
          padding: 4px 9px;
          font-size: 11px;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .tb-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.12);
        }
        .tb-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .tb-btn.accent {
          border-color: rgba(16, 185, 129, 0.35);
          color: #6ee7b7;
        }
        .tb-btn.ai {
          border-color: rgba(99, 102, 241, 0.45);
          background: rgba(99, 102, 241, 0.16);
          color: #c7d2fe;
        }
        .font-select {
          background: var(--background-tertiary, #111827);
          color: var(--text-secondary, #cbd5e1);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 5px;
          padding: 3px 6px;
          font-size: 11px;
        }
      `}</style>
    </div>
  );
};

export default EditorToolbar;
