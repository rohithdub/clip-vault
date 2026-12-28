import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches synchronous render/lifecycle errors in the React tree (AUD-05).
 * Note: Does not catch asynchronous promise rejections or event-handler errors,
 * which are handled explicitly via try/catch at each async boundary.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Intentionally avoid exposing stack traces or vault content in UI/telemetry
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text-primary)' }}
        role="alert"
      >
        <div
          className="max-w-md w-full rounded-2xl border p-8 text-center space-y-4 vault-modal-shadow"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger-text)' }}
          >
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-[19px] font-semibold tracking-tight">Something went wrong</h1>
            <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              CLIPVAULT ran into an unexpected display error. Your locally saved vault data in
              IndexedDB was not modified.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-medium border cursor-pointer"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface-secondary)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw className="w-4 h-4" />
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
