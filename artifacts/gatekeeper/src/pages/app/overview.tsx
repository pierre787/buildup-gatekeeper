import { Link } from 'wouter';
import { Cpu, Radio, CreditCard, Users as UsersIcon } from 'lucide-react';
import { useGetRegistrySummary, getGetRegistrySummaryQueryKey } from '@workspace/api-client-react';
import { Panel, ErrorBox, TestStamp } from '@/components/gk';
import { errInfo } from '@/lib/gk';
import { type Ctx } from './shell';
import { POLL, NoSite } from './common';

/* ================= Overview ================= */
export function OverviewPage({ ctx }: { ctx: Ctx }) {
  const { siteId } = ctx;
  const q = useGetRegistrySummary({ siteId }, { query: { queryKey: getGetRegistrySummaryQueryKey({ siteId }), enabled: !!siteId, refetchInterval: POLL } });
  if (!siteId) return <NoSite ctx={ctx} />;
  const s = q.data;
  const stats = [
    ['Workers registered', s?.workerCount, UsersIcon],
    ['RFID cards assigned', s?.rfidCount, CreditCard],
    ['BLE tags assigned', s?.bleCount, Radio],
  ] as const;
  return (
    <>
      {q.isError && <ErrorBox message={`Could not load the registry summary. ${errInfo(q.error).message}`} onRetry={() => q.refetch()} />}
      <div className="grid gap-4 md:grid-cols-3">
        {stats.map(([label, v, Icon], i) => (
          <div key={label} className="gk-rise rounded-lg border border-card-border bg-card p-5" style={{ animationDelay: `${i * 60}ms` }}>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="gk-label">{label}</span><Icon className="h-4 w-4" />
            </div>
            {q.isLoading ? <div className="mt-4 h-10 w-20 animate-pulse rounded bg-muted" /> : (
              <div className="mt-3 font-mono text-5xl font-medium tracking-tight" data-testid={`text-count-${i}`}>{v ?? '-'}</div>
            )}
            <div className="mt-3"><TestStamp>Test registry</TestStamp></div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <Panel title="What these numbers mean">
          <p className="text-sm leading-relaxed text-muted-foreground">
            These are counts of records saved in the GateKeeper test registry for this site. They are <b className="text-foreground">not</b> a headcount, and they do not say who is on site, who passed a gate, or which tags are nearby. Presence requires gate hardware, which is not connected.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/app/workers" className="inline-flex h-10 items-center rounded-md border border-input px-4 text-sm font-bold hover:bg-muted" data-testid="link-workers">Workers</Link>
            <Link href="/app/credentials" className="inline-flex h-10 items-center rounded-md border border-input px-4 text-sm font-bold hover:bg-muted" data-testid="link-credentials">Credentials</Link>
          </div>
        </Panel>
        <Panel title="Gate hardware">
          <div className="flex items-start gap-3">
            <Cpu className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div>
              <div className="font-bold" data-testid="status-hardware">Not connected</div>
              <p className="mt-1 text-sm text-muted-foreground">No RFID readers, BLE gateways or controllers report to this registry. Credentials stay unverified until a physical scan exists.</p>
            </div>
          </div>
          <div className="gk-hazard mt-5 h-1.5 rounded-full opacity-70" />
        </Panel>
      </div>
    </>
  );
}
