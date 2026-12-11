import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ShieldAlert, RefreshCw, Trash2, Copy, Check } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    copied: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null, copied: false };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('TrustX AI Uncaught Error Boundary Catch:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetSession = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {
      console.error('Failed to clear storage:', e);
    }
    window.location.href = '/';
  };

  private handleCopyDiagnostics = () => {
    const diagnostics = {
      message: this.state.error?.message,
      name: this.state.error?.name,
      stack: this.state.error?.stack,
      componentStack: this.state.errorInfo?.componentStack,
      url: window.location.href,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString()
    };
    navigator.clipboard.writeText(JSON.stringify(diagnostics, null, 2));
    this.setState({ copied: true });
    setTimeout(() => this.setState({ copied: false }), 2000);
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full overflow-y-auto overscroll-contain flex items-center justify-center p-4 sm:p-6 md:p-10 bg-[var(--tx-bg)] text-[var(--tx-text)]">
          <div className="w-full max-w-xl rounded-3xl bg-[var(--tx-surface)] border-2 border-[var(--tx-border)] p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--tx-warning)] border border-[var(--tx-border)] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-[var(--tx-warning-text)]" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--tx-text)]">
                  Forensic Safeguard Activated
                </h2>
                <p className="text-xs text-[var(--tx-muted)] mt-0.5">
                  TrustX AI captured an interface exception. Your cryptographic data remains safe.
                </p>
              </div>
            </div>

            <div className="mb-6 p-4 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-cta)] text-xs text-[var(--tx-text)]">
              <div className="font-bold text-[var(--tx-cta)] mb-1">
                {this.state.error?.name || 'Application Error'}
              </div>
              <p className="font-mono text-[11px] leading-relaxed break-words">
                {this.state.error?.message || 'An unexpected runtime error occurred while rendering the interface.'}
              </p>
            </div>

            {this.state.error?.stack && (
              <details className="mb-6 rounded-xl bg-[var(--tx-bg)] border border-[var(--tx-border)] p-3 text-[11px]">
                <summary className="font-semibold text-[var(--tx-text)] cursor-pointer select-none">
                  View Technical Diagnostics & Stack
                </summary>
                <pre className="mt-3 p-2 rounded bg-[var(--tx-surface)] text-[10px] text-[var(--tx-text)] overflow-x-auto max-h-48 font-mono">
                  {this.state.error.stack}
                </pre>
              </details>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs tx-btn-primary flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>Reload Workstation</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetSession}
                className="w-full sm:w-auto py-2.5 px-4 rounded-xl font-bold text-xs text-[var(--tx-warning-text)] bg-[var(--tx-warning)] border border-[var(--tx-border)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                title="Clears local state cache and reloads initial officer session"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Reset Cache</span>
              </button>

              <button
                type="button"
                onClick={this.handleCopyDiagnostics}
                className="w-full sm:w-auto py-2.5 px-3 rounded-xl font-bold text-xs text-[var(--tx-text)] bg-[var(--tx-bg)] hover:bg-[var(--tx-highlight)] border border-[var(--tx-border)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                title="Copy diagnostic error information to clipboard"
              >
                {this.state.copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--tx-cta)]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Info</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
