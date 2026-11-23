import type { ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img src={`${base}buildup-logo.png`} alt="BuildUp!" className="h-8 w-auto" />
      <span className={`border-l pl-3 text-xs font-bold uppercase tracking-[0.2em] ${light ? 'border-white/20 text-white/80' : 'border-border'}`}>
        GateKeeper
      </span>
    </div>
  );
}

export function TestStamp({ children = 'TEST' }: { children?: ReactNode }) {
  return (
    <span className="gk-label inline-flex items-center rounded-sm border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
      {children}
    </span>
  );
}

export function Unverified() {
  return (
    <span className="gk-label inline-flex items-center rounded-sm border border-foreground/25 px-1.5 py-0.5 text-[10px] text-muted-foreground">
      Unverified
    </span>
  );
}

export function Panel({ title, sub, action, children, className = '' }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`gk-rise rounded-lg border border-card-border bg-card ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm" data-testid="status-error">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button onClick={onRetry} className="inline-flex items-center gap-1 text-xs font-semibold text-destructive hover:underline" data-testid="button-retry">
          <RefreshCw className="h-3 w-3" /> Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-foreground/20 px-6 py-10 text-center">
      <div className="mx-auto mb-4 h-1.5 w-16 gk-hazard rounded-full opacity-80" />
      <h3 className="font-bold">{title}</h3>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Rows({ n = 4 }: { n?: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded bg-muted" />
      ))}
    </div>
  );
}

export function Field({ label, error, hint, children, full }: { label: string; error?: string; hint?: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={`grid gap-1.5 text-sm ${full ? 'md:col-span-2' : ''}`}>
      <span className="font-semibold">{label}</span>
      {children}
      {error ? (
        <span className="text-xs font-medium text-destructive" role="alert">{error}</span>
      ) : hint ? (
        <span className="text-xs text-muted-foreground">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputCls = (err?: string) =>
  `h-11 w-full rounded-md border bg-background px-3 text-[15px] outline-none transition-colors focus:border-foreground focus:ring-2 focus:ring-ring/20 ${err ? 'border-destructive' : 'border-input'}`;

export function Btn({ quiet, className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean }) {
  return (
    <button
      {...p}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-bold transition-opacity disabled:cursor-not-allowed disabled:opacity-50 ${
        quiet ? 'border border-input bg-card hover:bg-muted' : 'bg-primary text-primary-foreground hover:opacity-90'
      } ${className}`}
    />
  );
}

export function Notice({ kind, children }: { kind: 'ok' | 'err'; children: ReactNode }) {
  return (
    <div
      role={kind === 'ok' ? 'status' : 'alert'}
      className={`rounded-md border p-3 text-sm ${kind === 'ok' ? 'border-chart-2/40 bg-chart-2/10 text-[hsl(145_60%_24%)]' : 'border-destructive/30 bg-destructive/5 text-destructive'}`}
      data-testid={`status-save-${kind}`}
    >
      {children}
    </div>
  );
}
