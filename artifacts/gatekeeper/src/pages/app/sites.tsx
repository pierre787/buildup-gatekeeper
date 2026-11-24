import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useCreateSite, getListSitesQueryKey, getListUsersQueryKey, getGetCurrentUserQueryKey, type Site } from '@workspace/api-client-react';
import { Panel, ErrorBox, Empty, Rows, Field, inputCls, Btn, Notice, TestStamp } from '@/components/gk';
import { errInfo, isSuper, req, fmtDate, type FieldErrors } from '@/lib/gk';
import { useToast } from '@/hooks/use-toast';
import { type Ctx } from './shell';

/* ================= Sites ================= */
export function SitesPage({ ctx }: { ctx: Ctx }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const create = useCreateSite();
  const blank = { code: '', name: '', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto' };
  const [v, setV] = useState(blank);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const superUser = isSuper(ctx.user);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const data = { code: v.code.trim(), name: v.name.trim(), timezone: v.timezone.trim() };
    const fe: FieldErrors = {};
    const c = req(data.code, 'Site code', 60, 2) ?? (!/^[A-Za-z0-9_-]+$/.test(data.code) ? 'Use letters, digits, underscore or hyphen only.' : undefined);
    if (c) fe.code = c;
    const n = req(data.name, 'Site name', 150, 2); if (n) fe.name = n;
    const t = req(data.timezone, 'Time zone', 100); if (t) fe.timezone = t;
    setErrs(fe); setMsg(null);
    if (Object.keys(fe).length) return;
    create.mutate({ data }, {
      onSuccess: (site) => {
        qc.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        qc.invalidateQueries({ queryKey: getListUsersQueryKey() });
        qc.setQueryData(getListSitesQueryKey(), (old: Site[] | undefined) => [...(old ?? []).filter((x) => x.id !== site.id), site]);
        ctx.setSiteId(site.id);
        qc.invalidateQueries({ queryKey: getListSitesQueryKey() });
        setV(blank);
        setMsg({ kind: 'ok', text: `Site ${site.name} (${site.code}) created and selected.` });
        toast({ title: 'Site created', description: site.name });
      },
      onError: (err) => { const i = errInfo(err); setErrs(i.fields); setMsg({ kind: 'err', text: i.message }); },
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <Panel title="Sites" sub={superUser ? 'All sites in the registry.' : 'Sites you are a member of.'}>
        {ctx.sitesLoading ? <Rows /> : ctx.sitesError ? <ErrorBox message={errInfo(ctx.sitesError).message} onRetry={ctx.refetchSites} /> : !ctx.sites.length ? (
          <Empty title="No sites yet">{superUser ? 'Use the form to create the first site.' : 'Ask a super administrator to add you to a site.'}</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {ctx.sites.map((s) => {
              const sel = s.id === ctx.siteId;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 py-3" data-testid={`row-site-${s.id}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-semibold">{s.name} {s.isTest && <TestStamp />}</div>
                    <div className="font-mono text-xs text-muted-foreground">{s.code} · {s.timezone} · created {fmtDate(s.createdAt)}</div>
                  </div>
                  <Btn quiet={!sel} disabled={sel} onClick={() => ctx.setSiteId(s.id)} data-testid={`button-select-site-${s.id}`}>
                    {sel ? <><Check className="h-4 w-4" /> Selected</> : 'Select'}
                  </Btn>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      {superUser ? (
        <Panel title="Create site" sub="Super administrators only. Stored as a test site.">
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <Field label="Site code" error={errs.code} hint="2-60 characters: letters, digits, _ or -">
              <input className={inputCls(errs.code)} value={v.code} maxLength={60} onChange={(e) => setV({ ...v, code: e.target.value })} data-testid="input-site-code" />
            </Field>
            <Field label="Site name" error={errs.name}>
              <input className={inputCls(errs.name)} value={v.name} maxLength={150} onChange={(e) => setV({ ...v, name: e.target.value })} data-testid="input-site-name" />
            </Field>
            <Field label="Time zone (IANA)" error={errs.timezone} hint="For example America/Toronto">
              <input className={inputCls(errs.timezone)} value={v.timezone} maxLength={100} onChange={(e) => setV({ ...v, timezone: e.target.value })} data-testid="input-site-timezone" />
            </Field>
            {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
            <Btn type="submit" disabled={create.isPending} data-testid="button-create-site">{create.isPending ? 'Creating...' : 'Create site'}</Btn>
          </form>
        </Panel>
      ) : (
        <Panel title="Create site"><p className="text-sm text-muted-foreground">Only super administrators can create sites.</p></Panel>
      )}
    </div>
  );
}
