import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Radio, CreditCard } from 'lucide-react';
import { getListWorkersQueryKey, getListCredentialsQueryKey, getGetRegistrySummaryQueryKey } from '@workspace/api-client-react';
import { ErrorBox, Empty, Rows, Field, inputCls } from '@/components/gk';
import { errInfo, isSuper } from '@/lib/gk';
import { type Ctx } from './shell';

export const POLL = 15000;

export function useInvalidateSite() {
  const qc = useQueryClient();
  return (siteId: string) => {
    qc.invalidateQueries({ queryKey: getListWorkersQueryKey({ siteId }) });
    qc.invalidateQueries({ queryKey: getListCredentialsQueryKey({ siteId }) });
    qc.invalidateQueries({ queryKey: getGetRegistrySummaryQueryKey({ siteId }) });
  };
}

export function NoSite({ ctx }: { ctx: Ctx }) {
  if (ctx.sitesLoading) return <Rows n={3} />;
  if (ctx.sitesError) return <ErrorBox message={`Could not load sites. ${errInfo(ctx.sitesError).message}`} onRetry={ctx.refetchSites} />;
  return (
    <Empty
      title="No sites yet"
      action={isSuper(ctx.user) ? <Link href="/app/sites" className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground" data-testid="link-create-first-site"><Plus className="h-4 w-4" /> Create the first site</Link> : undefined}
    >
      {isSuper(ctx.user) ? 'Create a site to start enrolling test workers.' : 'You are not a member of any site. Ask a super administrator to add you to one.'}
    </Empty>
  );
}

export function KindToggle({ kind, onChange }: { kind: 'RFID' | 'BLE'; onChange: (k: 'RFID' | 'BLE') => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:col-span-2" role="radiogroup" aria-label="Credential kind">
      {(['RFID', 'BLE'] as const).map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={kind === k}
          onClick={() => onChange(k)}
          data-testid={`button-kind-${k.toLowerCase()}`}
          className={`flex h-14 items-center justify-center gap-2 rounded-md border-2 text-sm font-extrabold tracking-wide transition-colors ${kind === k ? 'border-primary bg-secondary text-secondary-foreground' : 'border-input bg-background hover:bg-muted'}`}
        >
          {k === 'RFID' ? <CreditCard className="h-4 w-4" /> : <Radio className="h-4 w-4" />} {k === 'RFID' ? 'RFID card' : 'BLE tag'}
        </button>
      ))}
    </div>
  );
}

export function IdentifierField({ kind, value, error, onChange }: { kind: 'RFID' | 'BLE'; value: string; error?: string; onChange: (v: string) => void }) {
  return (
    <Field full label={kind === 'RFID' ? 'RFID card number' : 'BLE tag MAC address'} error={error}
      hint={kind === 'RFID' ? 'Typed as text. Leading zeros are kept exactly.' : '12 hex digits or AA:BB:CC:DD:EE:FF. Saved in uppercase.'}>
      <input className={`${inputCls(error)} font-mono`} value={value} maxLength={128} autoComplete="off" spellCheck={false}
        placeholder={kind === 'RFID' ? '0004521877' : 'AA:BB:CC:DD:EE:FF'} onChange={(e) => onChange(e.target.value)} data-testid="input-identifier" />
    </Field>
  );
}
