import { Component } from 'react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('NovaOrbit UI ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: '#0b1026',
            color: '#f5f7ff',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '520px',
              width: '100%',
              background: '#131c3a',
              border: '1px solid rgba(255, 82, 82, 0.35)',
              borderRadius: '10px',
              padding: '24px',
            }}
          >
            <h2 style={{ marginTop: 0, color: '#ff8a80' }}>NovaOrbit encountered a rendering error</h2>
            <p style={{ color: '#b4c2df', fontSize: '14px', lineHeight: 1.5 }}>
              {this.state.error?.message || 'An unexpected error occurred in the interface.'}
            </p>
            <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
              <button
                type="button"
                onClick={this.handleReset}
                style={{
                  padding: '8px 14px',
                  borderRadius: '6px',
                  background: '#1e88e5',
                  color: '#fff',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Recover View
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  padding: '8px 14px',
                  borderRadius: '6px',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.15)',
                  cursor: 'pointer',
                }}
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
