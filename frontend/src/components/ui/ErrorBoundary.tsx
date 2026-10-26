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
        <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 sm:p-6 md:p-10 bg-[#06101F] text-[#F4F8FF]">
          <div className="w-full max-w-xl rounded-3xl bg-[#0A1930]/90 border border-rose-500/30 p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.8),0_0_30px_rgba(255,85,118,0.15)] backdrop-blur-xl">
            {/* Header with Icon */}
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 p-0.5 shadow-[0_0_20px_rgba(255,85,118,0.35)] shrink-0">
                <div className="w-full h-full rounded-[14px] bg-[#06101F] flex items-center justify-center">
                  <ShieldAlert className="w-6 h-6 text-rose-400" />
                </div>
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                  Forensic Safeguard Activated
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  TrustX AI captured an interface exception. Your cryptographic data remains safe.
                </p>
              </div>
            </div>

            {/* Error Message Box */}
            <div className="mb-6 p-4 rounded-xl bg-rose-950/40 border border-rose-500/25 text-xs text-rose-200">
              <div className="font-semibold text-rose-300 mb-1">
                {this.state.error?.name || 'Application Error'}
              </div>
              <p className="font-mono text-[11px] leading-relaxed break-words text-rose-100/90">
                {this.state.error?.message || 'An unexpected runtime error occurred while rendering the interface.'}
              </p>
            </div>

            {/* Collapsible Stack Trace */}
            {this.state.error?.stack && (
              <details className="mb-6 rounded-xl bg-slate-950/60 border border-slate-800 p-3 text-[11px]">
                <summary className="font-semibold text-slate-400 cursor-pointer select-none hover:text-slate-200 transition-colors">
                  View Technical Diagnostics & Stack
                </summary>
                <pre className="mt-3 p-2 rounded bg-black/60 text-[10px] text-slate-400 overflow-x-auto max-h-48 font-mono">
                  {this.state.error.stack}
                </pre>
              </details>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                onClick={this.handleReload}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-[#21D4FD] to-[#1687FF] hover:opacity-95 shadow-[0_0_15px_rgba(33,212,253,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Workstation</span>
              </button>

              <button
                onClick={this.handleResetSession}
                className="w-full sm:w-auto py-2.5 px-4 rounded-xl font-semibold text-xs text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                title="Clears local state cache and reloads initial officer session"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Cache</span>
              </button>

              <button
                onClick={this.handleCopyDiagnostics}
                className="w-full sm:w-auto py-2.5 px-3 rounded-xl font-semibold text-xs text-slate-300 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                title="Copy diagnostic error information to clipboard"
              >
                {this.state.copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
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
