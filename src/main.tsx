import {Component, type ErrorInfo, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false, message: ''};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error?.message || 'Unexpected rendering error'};
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Morden Football ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#050507',
            color: '#f1f5f9',
            fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
            textAlign: 'center',
          }}
        >
          <h1 style={{fontSize: '20px', fontWeight: 700, marginBottom: '8px', color: '#ff2a3a'}}>
            Morden Football failed to load
          </h1>
          <p style={{fontSize: '14px', color: '#94a3b8', maxWidth: '420px', marginBottom: '20px'}}>
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px',
              borderRadius: '10px',
              border: '1px solid rgba(255, 42, 58,0.4)',
              background: 'rgba(255, 42, 58,0.12)',
              color: '#ff2a3a',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
