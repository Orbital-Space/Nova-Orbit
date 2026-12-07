import { useState } from 'react';

/**
 * Lightweight hover/focus tooltip wrapper.
 */
const Tooltip = ({ text, children, position = 'top' }) => {
  const [visible, setVisible] = useState(false);

  if (!text) return children;

  return (
    <span
      className="no-tooltip-wrapper"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span className={`no-tooltip-bubble pos-${position}`} role="tooltip">
          {text}
        </span>
      )}

      <style jsx>{`
        .no-tooltip-wrapper {
          position: relative;
          display: inline-flex;
          align-items: center;
        }
        .no-tooltip-bubble {
          position: absolute;
          white-space: nowrap;
          background: #0f172a;
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.14);
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          z-index: 300;
          pointer-events: none;
        }
        .pos-top {
          bottom: calc(100% + 6px);
          left: 50%;
          transform: translateX(-50%);
        }
        .pos-bottom {
          top: calc(100% + 6px);
          left: 50%;
          transform: translateX(-50%);
        }
      `}</style>
    </span>
  );
};

export default Tooltip;
