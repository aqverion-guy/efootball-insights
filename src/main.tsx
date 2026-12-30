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
    console.error('ApexPitch ErrorBoundary:', error, info);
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
            background: '#05080f',
            color: '#f1f5f9',
            fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
            textAlign: 'center',
          }}
        >
          <h1 style={{fontSize: '20px', fontWeight: 700, marginBottom: '8px', color: '#a3ff12'}}>
            ApexPitch failed to load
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
              border: '1px solid rgba(163,255,18,0.4)',
              background: 'rgba(163,255,18,0.12)',
              color: '#a3ff12',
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
