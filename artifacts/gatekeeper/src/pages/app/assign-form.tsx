import { useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { useListWorkers, useAssignCredential, getListWorkersQueryKey } from '@workspace/api-client-react';
import { Panel, ErrorBox, Empty, Field, inputCls, Btn, Notice } from '@/components/gk';
import { errInfo, validateIdentifier, normalizeIdentifier, type FieldErrors } from '@/lib/gk';
import { useToast } from '@/hooks/use-toast';
import { POLL, useInvalidateSite, KindToggle, IdentifierField } from './common';

export function AssignForm({ siteId }: { siteId: string }) {
  const workers = useListWorkers({ siteId }, { query: { queryKey: getListWorkersQueryKey({ siteId }), enabled: !!siteId, refetchInterval: POLL } });
  const assign = useAssignCredential();
  const invalidate = useInvalidateSite();
  const { toast } = useToast();
  const [workerId, setWorkerId] = useState('');
  const [kind, setKind] = useState<'RFID' | 'BLE'>('RFID');
  const [identifier, setIdentifier] = useState('');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const validWorker = workers.data?.some((w) => w.id === workerId) ? workerId : '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const fe: FieldErrors = {};
    if (!validWorker) fe.workerId = 'Choose an existing worker.';
    const id = validateIdentifier(kind, identifier); if (id) fe.identifier = id;
    setErrs(fe); setMsg(null);
    if (Object.keys(fe).length) return;
    assign.mutate({ data: { siteId, workerId: validWorker, kind, identifier: normalizeIdentifier(kind, identifier) } }, {
      onSuccess: (c) => {
        invalidate(siteId);
        setIdentifier('');
        const text = `${c.kind} ${c.identifier} assigned to ${c.workerName}. Status: unverified.`;
        setMsg({ kind: 'ok', text });
        toast({ title: 'Credential assigned', description: text });
      },
      onError: (err) => { const i = errInfo(err); setErrs(i.fields); setMsg({ kind: 'err', text: `Not saved. ${i.message}` }); },
    });
  };

  return (
    <Panel title="Assign credential" sub="Add a card or tag to a worker already in the registry.">
      {workers.isError ? <ErrorBox message={errInfo(workers.error).message} onRetry={() => workers.refetch()} /> : !workers.isLoading && !workers.data?.length ? (
        <Empty title="No workers to assign to" action={<Link href="/app/workers" className="text-sm font-bold text-primary hover:underline">Enroll a worker first</Link>} />
      ) : (
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2" noValidate>
          <Field full label="Worker" error={errs.workerId}>
            <select className={inputCls(errs.workerId)} value={validWorker} disabled={workers.isLoading} onChange={(e) => { setWorkerId(e.target.value); setErrs((p) => ({ ...p, workerId: '' })); }} data-testid="select-worker">
              <option value="">{workers.isLoading ? 'Loading workers...' : 'Select a worker'}</option>
              {workers.data?.map((w) => <option key={w.id} value={w.id}>{w.lastName}, {w.firstName} ({w.employeeId})</option>)}
            </select>
          </Field>
          <KindToggle kind={kind} onChange={(k) => { setKind(k); setErrs((p) => ({ ...p, identifier: '' })); }} />
          <IdentifierField kind={kind} value={identifier} error={errs.identifier} onChange={(x) => { setIdentifier(x); setErrs((p) => ({ ...p, identifier: '' })); }} />
          {msg && <div className="md:col-span-2"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
          <Btn type="submit" className="h-12 md:col-span-2" disabled={assign.isPending} data-testid="button-assign">{assign.isPending ? 'Saving...' : 'Assign credential'}</Btn>
        </form>
      )}
    </Panel>
  );
}
