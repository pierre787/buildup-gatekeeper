import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useListUsers, useApproveUser, useSetUserSites, getListSitesQueryKey, getListUsersQueryKey, getGetCurrentUserQueryKey, Role, type ApprovedUser } from '@workspace/api-client-react';
import { Panel, ErrorBox, Empty, Rows, Field, inputCls, Btn, Notice } from '@/components/gk';
import { errInfo, ROLE_LABEL, type FieldErrors } from '@/lib/gk';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { type Ctx } from './shell';
import { POLL } from './common';

/* ================= Accounts ================= */
function SiteChecks({ ctx, value, onChange }: { ctx: Ctx; value: string[]; onChange: (v: string[]) => void }) {
  if (!ctx.sites.length) return <p className="text-xs text-muted-foreground">No sites exist yet.</p>;
  return (
    <div className="grid max-h-52 gap-1 overflow-y-auto rounded-md border border-input p-2">
      {ctx.sites.map((s) => (
        <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
          <input type="checkbox" className="accent-[hsl(var(--primary))]" checked={value.includes(s.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, s.id] : value.filter((x) => x !== s.id))} data-testid={`checkbox-site-${s.id}`} />
          {s.name} <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
        </label>
      ))}
    </div>
  );
}

export function AccountsPage({ ctx }: { ctx: Ctx }) {
  const q = useListUsers({ query: { queryKey: getListUsersQueryKey(), refetchInterval: POLL } });
  const qc = useQueryClient();
  const { toast } = useToast();
  const approve = useApproveUser();
  const setSites = useSetUserSites();
  const [v, setV] = useState<{ email: string; role: Role; siteIds: string[] }>({ email: '', role: Role.VIEWER, siteIds: [] });
  const [errs, setErrs] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [editing, setEditing] = useState<ApprovedUser | null>(null);
  const [editSites, setEditSites] = useState<string[]>([]);
  const [editErr, setEditErr] = useState('');
  const siteName = (id: string) => ctx.sites.find((s) => s.id === id)?.code ?? id.slice(0, 8);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: getListUsersQueryKey() });
    qc.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
    qc.invalidateQueries({ queryKey: getListSitesQueryKey() });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const email = v.email.trim().toLowerCase();
    const fe: FieldErrors = {};
    if (!email) fe.email = 'Email is required.';
    else if (email.length > 254) fe.email = 'Email must be 254 characters or fewer.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fe.email = 'Enter a valid email address.';
    if (v.siteIds.length > 100) fe.siteIds = 'At most 100 sites.';
    setErrs(fe); setMsg(null);
    if (Object.keys(fe).length) return;
    approve.mutate({ data: { email, role: v.role, siteIds: v.role === 'SUPER_ADMIN' ? [] : v.siteIds } }, {
      onSuccess: (u) => {
        refresh();
        setV({ email: '', role: Role.VIEWER, siteIds: [] });
        setMsg({ kind: 'ok', text: `${u.email} approved as ${ROLE_LABEL[u.role]}. They can now sign in with Google.` });
        toast({ title: 'Account approved', description: u.email });
      },
      onError: (err) => { const i = errInfo(err); setErrs(i.fields); setMsg({ kind: 'err', text: `Not saved. ${i.message}` }); },
    });
  };

  const saveSites = () => {
    if (!editing) return;
    setEditErr('');
    setSites.mutate({ id: editing.id, data: { siteIds: editSites } }, {
      onSuccess: (u) => { refresh(); setEditing(null); toast({ title: 'Site membership replaced', description: u.email }); },
      onError: (err) => setEditErr(errInfo(err).message),
    });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Panel title="Approved accounts" sub="Roles are set at approval. Site membership can be replaced below.">
        {q.isLoading ? <Rows /> : q.isError ? <ErrorBox message={errInfo(q.error).message} onRetry={() => q.refetch()} /> : !q.data?.length ? (
          <Empty title="No approved accounts" />
        ) : (
          <ul className="divide-y divide-border">
            {q.data.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-3" data-testid={`row-user-${u.id}`}>
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                  {(u.displayName || u.email).slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{u.displayName || u.email} {!u.enabled && <span className="gk-label ml-1 text-destructive">Disabled</span>}</div>
                  <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span className="gk-label rounded-sm bg-muted px-1.5 py-0.5">{ROLE_LABEL[u.role]}</span>
                    {u.role === 'SUPER_ADMIN' ? <span className="text-xs text-muted-foreground">All sites</span> : u.siteIds.length ? u.siteIds.map((id) => (
                      <span key={id} className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-[10px]">{siteName(id)}</span>
                    )) : <span className="text-xs text-muted-foreground">No sites</span>}
                  </div>
                </div>
                {u.role !== 'SUPER_ADMIN' && (
                  <Btn quiet onClick={() => { setEditing(u); setEditSites(u.siteIds); setEditErr(''); }} data-testid={`button-edit-sites-${u.id}`}>Sites</Btn>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Approve account" sub="The person signs in with this exact Google email.">
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="Google email" error={errs.email}>
            <input type="email" className={inputCls(errs.email)} value={v.email} maxLength={254} onChange={(e) => setV({ ...v, email: e.target.value })} data-testid="input-approve-email" />
          </Field>
          <Field label="Role" error={errs.role}>
            <select className={inputCls(errs.role)} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as Role })} data-testid="select-approve-role">
              {Object.values(Role).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </Field>
          {v.role !== 'SUPER_ADMIN' ? (
            <div className="grid gap-1.5 text-sm">
              <span className="font-semibold">Sites</span>
              <SiteChecks ctx={ctx} value={v.siteIds} onChange={(siteIds) => setV({ ...v, siteIds })} />
              {errs.siteIds && <span className="text-xs text-destructive">{errs.siteIds}</span>}
            </div>
          ) : <p className="text-xs text-muted-foreground">Super administrators can access every site.</p>}
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
          <Btn type="submit" disabled={approve.isPending} data-testid="button-approve">{approve.isPending ? 'Approving...' : 'Approve account'}</Btn>
        </form>
      </Panel>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace site membership</DialogTitle>
            <DialogDescription>{editing?.email}. The selection below replaces all current memberships.</DialogDescription>
          </DialogHeader>
          <SiteChecks ctx={ctx} value={editSites} onChange={setEditSites} />
          {editErr && <Notice kind="err">{editErr}</Notice>}
          <div className="flex justify-end gap-2">
            <Btn quiet onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn onClick={saveSites} disabled={setSites.isPending} data-testid="button-save-sites">{setSites.isPending ? 'Saving...' : 'Save membership'}</Btn>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
