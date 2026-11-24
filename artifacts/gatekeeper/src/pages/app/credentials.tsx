import { useListCredentials, getListCredentialsQueryKey } from '@workspace/api-client-react';
import { Panel, ErrorBox, Empty, Rows, TestStamp, Unverified } from '@/components/gk';
import { errInfo, canEnroll, fmtDate } from '@/lib/gk';
import { type Ctx } from './shell';
import { POLL, NoSite } from './common';
import { AssignForm } from './assign-form';

/* ================= Credentials ================= */
export function CredentialsPage({ ctx }: { ctx: Ctx }) {
  const { siteId } = ctx;
  const q = useListCredentials({ siteId }, { query: { queryKey: getListCredentialsQueryKey({ siteId }), enabled: !!siteId, refetchInterval: POLL } });
  if (!siteId) return <NoSite ctx={ctx} />;
  const editable = canEnroll(ctx.user, siteId);
  return (
    <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
      <Panel title="Assigned credentials" sub="Typed identifiers only. None has been physically scanned.">
        {q.isLoading ? <Rows /> : q.isError ? <ErrorBox message={errInfo(q.error).message} onRetry={() => q.refetch()} /> : !q.data?.length ? (
          <Empty title="No credentials assigned">Credentials appear here after enrollment or assignment.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {q.data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3" data-testid={`row-credential-${c.id}`}>
                <span className="gk-label w-12 shrink-0 rounded-sm bg-secondary px-1.5 py-1 text-center text-secondary-foreground">{c.kind}</span>
                <div className="min-w-0 flex-1">
                  <div className="break-all font-mono text-sm">{c.identifier}</div>
                  <div className="text-xs text-muted-foreground">{c.workerName} · {fmtDate(c.createdAt)}</div>
                </div>
                <div className="flex gap-1.5"><Unverified />{c.isTest && <TestStamp />}</div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {editable ? <AssignForm key={`${ctx.user.id}:${siteId}`} siteId={siteId} /> : (
        <Panel title="Assign credential"><p className="text-sm text-muted-foreground">Your role is read-only at this site.</p></Panel>
      )}
    </div>
  );
}
