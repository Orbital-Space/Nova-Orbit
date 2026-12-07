import { useState, useRef, useEffect } from 'react';

/**
 * Click-to-open dropdown menu with outside-click dismissal.
 */
const Dropdown = ({ trigger, items = [], onSelect, align = 'left' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="no-dropdown" ref={containerRef}>
      <div
        className="no-dropdown-trigger"
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
      >
        {trigger}
      </div>

      {open && (
        <ul className={`no-dropdown-menu align-${align}`} role="menu">
          {items.map((item) => (
            <li key={item.value || item.label} role="none">
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className="no-dropdown-item"
                onClick={() => {
                  setOpen(false);
                  onSelect?.(item.value ?? item);
                }}
              >
                {item.label || item.value}
              </button>
            </li>
          ))}
        </ul>
      )}

      <style jsx>{`
        .no-dropdown {
          position: relative;
          display: inline-block;
        }
        .no-dropdown-menu {
          position: absolute;
          top: calc(100% + 4px);
          min-width: 170px;
          margin: 0;
          padding: 4px;
          list-style: none;
          background: var(--background-secondary, #161b26);
          border: 1px solid var(--border-color, rgba(255, 255, 255, 0.12));
          border-radius: 6px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
          z-index: 200;
        }
        .align-left {
          left: 0;
        }
        .align-right {
          right: 0;
        }
        .no-dropdown-item {
          width: 100%;
          text-align: left;
          padding: 7px 10px;
          border: none;
          border-radius: 4px;
          background: transparent;
          color: var(--text-primary, #f1f5f9);
          font-size: 12px;
          cursor: pointer;
        }
        .no-dropdown-item:hover:not(:disabled) {
          background: rgba(99, 102, 241, 0.16);
        }
        .no-dropdown-item:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};

export default Dropdown;
