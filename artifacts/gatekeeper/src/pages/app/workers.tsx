import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useListWorkers, getListWorkersQueryKey, type Site } from '@workspace/api-client-react';
import { Panel, ErrorBox, Empty, Rows, TestStamp } from '@/components/gk';
import { errInfo, canEnroll } from '@/lib/gk';
import { type Ctx } from './shell';
import { POLL, NoSite } from './common';
import { EnrollForm } from './enroll-form';

/* ================= Workers ================= */
export function WorkersPage({ ctx }: { ctx: Ctx }) {
  const { siteId } = ctx;
  const q = useListWorkers({ siteId }, { query: { queryKey: getListWorkersQueryKey({ siteId }), enabled: !!siteId, refetchInterval: POLL } });
  const [term, setTerm] = useState('');
  const rows = useMemo(() => {
    const t = term.trim().toLowerCase();
    const all = q.data ?? [];
    return t ? all.filter((w) => `${w.firstName} ${w.lastName} ${w.employer} ${w.employeeId}`.toLowerCase().includes(t)) : all;
  }, [q.data, term]);
  if (!siteId) return <NoSite ctx={ctx} />;
  const editable = canEnroll(ctx.user, siteId);
  return (
    <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
      <Panel
        title="Registered workers"
        sub="Saved test records. Registration is not presence."
        action={
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Filter" className="h-9 w-44 rounded-md border border-input bg-background pl-9 pr-3 text-sm" data-testid="input-filter-workers" />
          </div>
        }
      >
        {q.isLoading ? <Rows /> : q.isError ? <ErrorBox message={errInfo(q.error).message} onRetry={() => q.refetch()} /> : !q.data?.length ? (
          <Empty title="No workers registered">{editable ? 'Use the enrollment form to register the first test worker.' : 'Nothing has been enrolled at this site yet.'}</Empty>
        ) : !rows.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No workers match "{term}".</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="gk-label text-left text-muted-foreground"><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Employer</th><th className="pb-2 font-medium">Employee ID</th><th className="pb-2 font-medium">Emergency contact</th><th className="pb-2" /></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((w) => (
                  <tr key={w.id} data-testid={`row-worker-${w.id}`}>
                    <td className="py-3 pr-4 font-semibold">{w.firstName} {w.lastName}</td>
                    <td className="py-3 pr-4">{w.employer}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{w.employeeId}</td>
                    <td className="py-3 pr-4 text-xs">{w.emergencyName}<div className="font-mono text-muted-foreground">{w.emergencyNumber}</div></td>
                    <td className="py-3">{w.isTest && <TestStamp />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {editable ? <EnrollForm key={`${ctx.user.id}:${siteId}`} siteId={siteId} /> : (
        <Panel title="Enroll worker"><p className="text-sm text-muted-foreground">Your role is read-only at this site. Site administrators and gate operators can enroll workers.</p></Panel>
      )}
    </div>
  );
}
