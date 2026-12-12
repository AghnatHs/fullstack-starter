import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  useId,
} from 'react';
import { TriangleAlert } from 'lucide-react';

const buttonVariants = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  'danger-outline': 'btn-danger-outline',
} as const;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly loading?: boolean;
  readonly variant?: keyof typeof buttonVariants;
};

export function Button({
  children,
  className = '',
  disabled,
  loading = false,
  type = 'button',
  variant = 'secondary',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  readonly error?: string;
  readonly hint?: string;
  readonly label: string;
};

export function Field({ error, hint, label, ...props }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="grid max-w-[560px] gap-1.5">
      <label htmlFor={id} className="text-label font-semibold">
        {label}
      </label>
      <input
        id={id}
        className={`field ${error ? 'border-danger-fg focus:border-danger-fg focus:outline-danger-fg' : ''}`}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="text-caption text-fg-3">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-caption text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  readonly error?: string;
  readonly hint?: string;
  readonly label: string;
};

export function TextAreaField({ error, hint, label, ...props }: TextAreaFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="grid max-w-[560px] gap-1.5">
      <label htmlFor={id} className="text-label font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        className={`field min-h-32 py-2 ${error ? 'border-danger-fg focus:border-danger-fg focus:outline-danger-fg' : ''}`}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="text-caption text-fg-3">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-caption text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ErrorNotice({
  errors = [],
  message,
}: {
  readonly errors?: readonly string[];
  readonly message: string;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-danger-bd bg-danger-bg px-3 py-2 text-body-sm text-danger-fg"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold">{message}</p>
        {errors.length > 0 ? (
          <ul className="list-disc space-y-0.5 pl-4">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export function Skeleton({ className = '' }: { readonly className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}

export function TableSkeleton({
  columns = 4,
  label = 'Loading records...',
  rows = 4,
}: {
  readonly columns?: number;
  readonly label?: string;
  readonly rows?: number;
}) {
  const widths = ['w-14', 'w-16', 'w-20', 'w-24', 'w-28', 'w-32'];
  const rowKeys = ['first', 'second', 'third', 'fourth'];
  const visibleWidths = widths.slice(0, columns);
  return (
    <div role="status" className="overflow-hidden">
      <span className="visually-hidden">{label}</span>
      <table aria-hidden="true" className="data-table">
        <thead>
          <tr>
            {visibleWidths.map((width) => (
              <th key={width}>
                <Skeleton className="h-2.5 w-14" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowKeys.slice(0, rows).map((rowKey) => (
            <tr key={rowKey}>
              {visibleWidths.map((width) => (
                <td key={`${rowKey}-${width}`}>
                  <Skeleton className={`h-3 ${width}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyState({
  action,
  children,
}: {
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-4 text-body text-fg-2">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Panel({
  actions,
  children,
  className = '',
  description,
  title,
}: {
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly description?: string;
  readonly title?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b border-stroke-2 px-3 py-2">
          <div>
            <h2 className="text-section font-semibold">{title}</h2>
            {description ? <p className="mt-0.5 text-body-sm text-fg-3">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function PageHeader({
  actions,
  breadcrumb,
  description,
  meta,
  title,
}: {
  readonly actions?: ReactNode;
  readonly breadcrumb: string;
  readonly description?: string;
  readonly meta?: ReactNode;
  readonly title: string;
}) {
  return (
    <div className="mb-3.5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-body-sm text-fg-3">
          <span>{breadcrumb}</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-semibold text-fg-1">
            {title}
          </span>
        </nav>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <h1 className="text-title">{title}</h1>
          {meta}
        </div>
        {description ? (
          <p className="mt-1 max-w-[80ch] text-body-sm text-fg-3">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

const badgeTones = {
  neutral: 'badge-neutral',
  info: 'badge-info',
  success: 'badge-success',
  warning: 'badge-warning',
  danger: 'badge-danger',
} as const;

export function Badge({
  children,
  tone = 'neutral',
}: {
  readonly children: ReactNode;
  readonly tone?: keyof typeof badgeTones;
}) {
  return <span className={`badge ${badgeTones[tone]}`}>{children}</span>;
}

export function Tag({ children }: { readonly children: ReactNode }) {
  return <span className="tag">{children}</span>;
}

export function SummaryGrid({ children }: { readonly children: ReactNode }) {
  return <div className="summary-grid">{children}</div>;
}

export function SummaryCell({
  label,
  value,
}: {
  readonly label: string;
  readonly value: ReactNode;
}) {
  return (
    <div className="summary-cell">
      <p className="summary-label">{label}</p>
      <div className="summary-value">{value}</div>
    </div>
  );
}
