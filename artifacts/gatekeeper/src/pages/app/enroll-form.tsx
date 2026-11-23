import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { useEnrollWorker } from '@workspace/api-client-react';
import { Panel, Field, inputCls, Btn, Notice } from '@/components/gk';
import { errInfo, req, validateIdentifier, normalizeIdentifier, validatePhone, WORKER_FIELDS, type FieldErrors } from '@/lib/gk';
import { useToast } from '@/hooks/use-toast';
import { useInvalidateSite, KindToggle, IdentifierField } from './common';

export function EnrollForm({ siteId }: { siteId: string }) {
  const enroll = useEnrollWorker();
  const invalidate = useInvalidateSite();
  const { toast } = useToast();
  const blank = { firstName: '', lastName: '', employer: '', employeeId: '', emergencyName: '', emergencyNumber: '', identifier: '' };
  const [v, setV] = useState(blank);
  const [kind, setKind] = useState<'RFID' | 'BLE'>('RFID');
  const [errs, setErrs] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const set = (k: keyof typeof blank, val: string) => { setV((p) => ({ ...p, [k]: val })); setErrs((p) => ({ ...p, [k]: '' })); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const fe: FieldErrors = {};
    for (const [k, label, max] of WORKER_FIELDS) { const m = req(v[k], label, max); if (m) fe[k] = m; }
    const p = validatePhone(v.emergencyNumber); if (p) fe.emergencyNumber = p;
    const id = validateIdentifier(kind, v.identifier); if (id) fe.identifier = id;
    setErrs(fe); setMsg(null);
    if (Object.keys(fe).some((k) => fe[k])) { setMsg({ kind: 'err', text: 'Check the highlighted fields. Nothing was saved.' }); return; }
    const data = {
      siteId, kind,
      firstName: v.firstName.trim(), lastName: v.lastName.trim(), employer: v.employer.trim(), employeeId: v.employeeId.trim(),
      emergencyName: v.emergencyName.trim(), emergencyNumber: v.emergencyNumber.trim(), identifier: normalizeIdentifier(kind, v.identifier),
    };
    enroll.mutate({ data }, {
      onSuccess: (r) => {
        invalidate(siteId);
        setV(blank);
        const text = `${r.worker.firstName} ${r.worker.lastName} saved as a TEST record with ${r.credential.kind} ${r.credential.identifier} (unverified).`;
        setMsg({ kind: 'ok', text });
        toast({ title: 'Worker enrolled', description: text });
      },
      onError: (err) => { const i = errInfo(err); setErrs(i.fields); setMsg({ kind: 'err', text: `Not saved. ${i.message}` }); },
    });
  };

  return (
    <Panel title="Enroll worker" sub="Worker and credential are saved together, or not at all. All fields required.">
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-2" noValidate>
        <KindToggle kind={kind} onChange={(k) => { setKind(k); setErrs((p) => ({ ...p, identifier: '' })); }} />
        <IdentifierField kind={kind} value={v.identifier} error={errs.identifier} onChange={(x) => set('identifier', x)} />
        {WORKER_FIELDS.map(([k, label, max]) => (
          <Field key={k} label={label} error={errs[k]}>
            <input className={inputCls(errs[k])} value={v[k]} maxLength={max} autoComplete="off" onChange={(e) => set(k, e.target.value)} data-testid={`input-${k}`} />
          </Field>
        ))}
        <Field label="Emergency contact number" error={errs.emergencyNumber} hint="At least 7 digits">
          <input type="tel" className={inputCls(errs.emergencyNumber)} value={v.emergencyNumber} maxLength={35} onChange={(e) => set('emergencyNumber', e.target.value)} data-testid="input-emergencyNumber" />
        </Field>
        {msg && <div className="md:col-span-2"><Notice kind={msg.kind}>{msg.text}</Notice></div>}
        <div className="flex gap-2 md:col-span-2">
          <Btn type="submit" className="h-12 flex-1" disabled={enroll.isPending} data-testid="button-enroll">{enroll.isPending ? 'Saving...' : 'Save test enrollment'}</Btn>
          <Btn type="button" quiet className="h-12" onClick={() => { setV(blank); setErrs({}); setMsg(null); }} data-testid="button-clear">Clear</Btn>
        </div>
      </form>
    </Panel>
  );
}
