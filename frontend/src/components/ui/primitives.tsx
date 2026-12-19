import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, Inbox, Loader2, RefreshCw, X } from 'lucide-react';

// ============================================================================
// Button
// ============================================================================

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  const variantCls: Record<ButtonVariant, string> = {
    primary: 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)] border border-transparent hover:opacity-95 shadow-sm',
    secondary: 'bg-[var(--tx-surface)] text-[var(--tx-text)] border border-[var(--tx-border-strong)] hover:bg-[var(--tx-highlight)]',
    ghost: 'bg-transparent text-[var(--tx-text)] border border-transparent hover:bg-[var(--tx-highlight)]',
    danger: 'bg-[#991B1B] text-white border border-transparent hover:bg-[#7F1D1D] shadow-sm',
  };

  const sizeCls: Record<ButtonSize, string> = {
    sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-lg',
    md: 'min-h-[44px] px-4 py-2 text-xs sm:text-sm rounded-xl',
    lg: 'min-h-[48px] px-5 py-2.5 text-sm rounded-xl',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-cta)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variantCls[variant]} ${sizeCls[size]} ${className}`.trim()}
      {...rest}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" /> : leftIcon}
      <span>{children}</span>
    </button>
  );
};

// ============================================================================
// Form Controls (Input, Select, Textarea)
// ============================================================================

interface FieldWrapperProps {
  label?: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

const FieldWrapper: React.FC<FieldWrapperProps> = ({ label, htmlFor, hint, error, required, children }) => (
  <div className="space-y-1.5">
    {label && (
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-[var(--tx-text)]">
        {label}
        {required && <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>}
      </label>
    )}
    {children}
    {hint && !error && (
      <p id={`${htmlFor}-hint`} className="text-[11px] text-[var(--tx-muted)]">
        {hint}
      </p>
    )}
    {error && (
      <p id={`${htmlFor}-error`} role="alert" className="text-[11px] font-medium text-red-600 dark:text-red-400">
        {error}
      </p>
    )}
  </div>
);

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, hint, error, id, required, className = '', ...rest }) => {
  const autoId = useId();
  const fieldId = id || autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <FieldWrapper label={label} htmlFor={fieldId} hint={hint} error={error} required={required}>
      <input
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--tx-surface)] border text-sm text-[var(--tx-text)] placeholder:text-[var(--tx-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${
          error ? 'border-red-500' : 'border-[var(--tx-border-strong)]'
        } ${className}`.trim()}
        {...rest}
      />
    </FieldWrapper>
  );
};

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Select: React.FC<SelectProps> = ({ label, hint, error, id, required, className = '', children, ...rest }) => {
  const autoId = useId();
  const fieldId = id || autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <FieldWrapper label={label} htmlFor={fieldId} hint={hint} error={error} required={required}>
      <select
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--tx-surface)] border text-sm text-[var(--tx-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${
          error ? 'border-red-500' : 'border-[var(--tx-border-strong)]'
        } ${className}`.trim()}
        {...rest}
      >
        {children}
      </select>
    </FieldWrapper>
  );
};

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea: React.FC<TextareaProps> = ({ label, hint, error, id, required, className = '', ...rest }) => {
  const autoId = useId();
  const fieldId = id || autoId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <FieldWrapper label={label} htmlFor={fieldId} hint={hint} error={error} required={required}>
      <textarea
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-[96px] px-3.5 py-2.5 rounded-xl bg-[var(--tx-surface)] border text-sm text-[var(--tx-text)] placeholder:text-[var(--tx-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tx-cta)] ${
          error ? 'border-red-500' : 'border-[var(--tx-border-strong)]'
        } ${className}`.trim()}
        {...rest}
      />
    </FieldWrapper>
  );
};

// ============================================================================
// Modal & Drawer with Focus Trap & Escape Handling
// ============================================================================

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, subtitle, size = 'lg', children }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && containerRef.current) {
        const focusables = Array.from(
          containerRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const maxW = size === 'md' ? 'max-w-lg' : size === 'xl' ? 'max-w-6xl' : 'max-w-3xl';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${maxW} max-h-[92vh] flex flex-col rounded-2xl bg-[var(--tx-surface)] border border-[var(--tx-border-strong)] shadow-2xl overflow-hidden`}
      >
        <div className="px-5 py-4 border-b border-[var(--tx-border)] flex items-center justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-base font-bold text-[var(--tx-text)]">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[var(--tx-muted)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[var(--tx-muted)] hover:text-[var(--tx-text)] hover:bg-[var(--tx-highlight)] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
};

// ============================================================================
// Badge, Tooltip, Skeleton, EmptyState, ErrorState, Stepper
// ============================================================================

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export const Badge: React.FC<{ tone?: BadgeTone; icon?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  tone = 'neutral',
  icon,
  children,
  className = '',
}) => {
  const toneCls: Record<BadgeTone, string> = {
    neutral: 'bg-[var(--tx-bg)] text-[var(--tx-text)] border-[var(--tx-border-strong)]',
    info: 'bg-indigo-100 text-indigo-900 border-indigo-400 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-500',
    success: 'bg-emerald-100 text-emerald-900 border-emerald-500 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-500',
    warning: 'bg-amber-100 text-amber-900 border-amber-500 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-500',
    danger: 'bg-red-100 text-red-900 border-red-500 dark:bg-red-950 dark:text-red-200 dark:border-red-500',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${toneCls[tone]} ${className}`.trim()}>
      {icon}
      <span>{children}</span>
    </span>
  );
};

export const Tooltip: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <span className="relative group inline-flex items-center" title={label}>
    {children}
    <span
      role="tooltip"
      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-medium whitespace-nowrap z-50 shadow-md"
    >
      {label}
    </span>
  </span>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-lg bg-[var(--tx-border)]/45 ${className}`.trim()} />
);

export const CardSkeletonList: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading records">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="p-4 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-2.5">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
        <Skeleton className="h-3 w-3/4" />
      </div>
    ))}
  </div>
);

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, actionLabel, onAction, icon }) => (
  <div className="p-8 rounded-2xl border border-dashed border-[var(--tx-border-strong)] bg-[var(--tx-surface)] text-center space-y-3">
    <div className="w-11 h-11 rounded-xl bg-[var(--tx-highlight)] text-[var(--tx-cta)] flex items-center justify-center mx-auto">
      {icon || <Inbox className="w-5 h-5" aria-hidden="true" />}
    </div>
    <div className="space-y-1 max-w-md mx-auto">
      <h3 className="text-sm font-bold text-[var(--tx-text)]">{title}</h3>
      <p className="text-xs text-[var(--tx-muted)] leading-relaxed">{description}</p>
    </div>
    {actionLabel && onAction && (
      <div className="pt-1">
        <Button size="sm" variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    )}
  </div>
);

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load data',
  message,
  onRetry,
  retryLabel = 'Try again',
}) => (
  <div role="alert" className="p-6 rounded-2xl border border-red-400/50 bg-red-50/80 dark:bg-red-950/30 text-center space-y-3">
    <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 flex items-center justify-center mx-auto">
      <AlertTriangle className="w-5 h-5" aria-hidden="true" />
    </div>
    <div className="space-y-1 max-w-md mx-auto">
      <h3 className="text-sm font-bold text-[var(--tx-text)]">{title}</h3>
      <p className="text-xs text-[var(--tx-muted)]">{message}</p>
    </div>
    {onRetry && (
      <Button size="sm" variant="secondary" onClick={onRetry} leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}>
        {retryLabel}
      </Button>
    )}
  </div>
);

export interface StepperItem {
  id: string;
  label: string;
  description?: string;
}

export const Stepper: React.FC<{ steps: StepperItem[]; currentStepIndex: number }> = ({ steps, currentStepIndex }) => (
  <nav aria-label="Progress" className="w-full">
    <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {steps.map((step, idx) => {
        const done = idx < currentStepIndex;
        const active = idx === currentStepIndex;
        return (
          <li
            key={step.id}
            aria-current={active ? 'step' : undefined}
            className={`p-2.5 rounded-xl border text-left transition-colors ${
              active
                ? 'border-[var(--tx-cta)] bg-[var(--tx-highlight)]'
                : done
                ? 'border-emerald-500/50 bg-emerald-50/60 dark:bg-emerald-950/20'
                : 'border-[var(--tx-border)] bg-[var(--tx-surface)]'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                    : done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--tx-border)]/40 text-[var(--tx-text)]'
                }`}
              >
                {done ? '✓' : idx + 1}
              </span>
              <span className="text-xs font-bold text-[var(--tx-text)] truncate">{step.label}</span>
            </div>
          </li>
        );
      })}
    </ol>
  </nav>
);

// ============================================================================
// Table (Desktop table collapsing to accessible cards on small viewports)
// ============================================================================

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
}

export function Table<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try changing your search filter or check back later.',
}: {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <div className="w-full">
      <div className="hidden md:block overflow-x-auto rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface)]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--tx-border)] bg-[var(--tx-bg)]">
              {columns.map((col) => (
                <th key={col.key} scope="col" className="px-4 py-3 text-xs font-semibold text-[var(--tx-muted)] uppercase tracking-wider">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--tx-border)]">
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? 'hover:bg-[var(--tx-highlight)] cursor-pointer transition-colors' : ''}
              >
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-xs text-[var(--tx-text)]">
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="md:hidden space-y-2.5">
        {data.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className="p-3.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface)] space-y-2"
          >
            {columns.map((col) => (
              <div key={col.key} className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--tx-muted)]">{col.header}</span>
                <span className="text-[var(--tx-text)] text-right">{col.render(row)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// Tabs & Drawer
// ============================================================================

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel = 'Section tabs',
}: {
  tabs: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="inline-flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-bg)]">
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              selected
                ? 'bg-[var(--tx-cta)] text-[var(--tx-cta-text)]'
                : 'text-[var(--tx-muted)] hover:text-[var(--tx-text)] hover:bg-[var(--tx-surface)]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export const Drawer: React.FC<ModalProps> = (props) => <Modal {...props} />;

export function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (!raw || lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Connection interrupted. Please check your internet connection and try again.';
  }
  if (lower.includes('401') || lower.includes('unauthorized') || lower.includes('expired')) {
    return 'Your session has expired. Please sign in again to continue.';
  }
  if (lower.includes('403') || lower.includes('forbidden')) {
    return 'You do not have permission to perform this action.';
  }
  if (lower.includes('429') || lower.includes('rate limit')) {
    return 'Too many requests in a short time. Please wait a moment and try again.';
  }
  if (lower.includes('404')) {
    return 'The requested record could not be found.';
  }
  if (lower.includes('500') || lower.includes('internal')) {
    return 'The verification service encountered a temporary error. Please retry shortly.';
  }
  return raw;
}
