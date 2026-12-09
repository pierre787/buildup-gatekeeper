import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { LayoutDashboard, Activity, Building2, Users, ContactRound, ShieldCheck, Settings, LogOut, Cpu, FlaskConical } from 'lucide-react';
import {
  useGetCurrentUser,
  useListSites,
  useSignOut,
  getGetCurrentUserQueryKey,
  getListSitesQueryKey,
  type SessionUser,
  type Site,
} from '@workspace/api-client-react';
import { Wordmark, ErrorBox, Btn } from '@/components/gk';
import { errInfo, isSuper, ROLE_LABEL } from '@/lib/gk';
import { OverviewPage } from './overview';
import { LivePage } from './live';
import { SitesPage } from './sites';
import { WorkersPage } from './workers';
import { CredentialsPage } from './credentials';
import { SettingsPage } from './settings';
import { AccountsPage } from './accounts';
import NotFound from '@/pages/not-found';

export interface Ctx {
  user: SessionUser;
  sites: Site[];
  siteId: string;
  setSiteId: (id: string) => void;
  sitesLoading: boolean;
  sitesError: unknown;
  refetchSites: () => void;
}

const NAV = [
  ['', 'Overview', LayoutDashboard],
  ['live', 'Live & RFID', Activity],
  ['sites', 'Sites', Building2],
  ['workers', 'Workers', Users],
  ['credentials', 'Credentials', ContactRound],
  ['settings', 'Settings', Settings],
  ['accounts', 'Accounts', ShieldCheck],
] as const;

export default function AppRoot() {
  const params = useParams<{ section?: string }>();
  const section = params.section ?? '';
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const hadUser = useRef(false);
  const me = useGetCurrentUser({
    query: { queryKey: getGetCurrentUserQueryKey(), retry: false, refetchInterval: 15000, refetchOnWindowFocus: true },
  });
  const status = me.isError ? errInfo(me.error).status : undefined;

  useEffect(() => {
    if (me.data) hadUser.current = true;
  }, [me.data]);

  useEffect(() => {
    if (status === 401 || status === 403) {
      const expired = hadUser.current;
      qc.clear();
      navigate(expired ? '/sign-in?reason=expired' : '/sign-in');
    }
  }, [status, navigate, qc]);

  if (me.isLoading || status === 401 || status === 403) return <ShellSkeleton />;
  if (me.isError || !me.data)
    return (
      <div className="grid min-h-[100dvh] place-items-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Wordmark />
          <ErrorBox message={`Could not confirm your session. ${errInfo(me.error).message}`} onRetry={() => me.refetch()} />
        </div>
      </div>
    );
  return <Shell user={me.data} section={section} />;
}

function Shell({ user, section }: { user: SessionUser; section: string }) {
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const [selectedId, setSiteIdRaw] = useState('');
  const sitesQ = useListSites({ query: { queryKey: getListSitesQueryKey(), refetchInterval: 15000 } });
  const signOut = useSignOut();
  const [signOutErr, setSignOutErr] = useState('');
  const membershipKey = `${user.id}|${user.role}|${[...user.siteIds].sort().join(',')}`;
  // Authorized sites derive from the latest /me, not only the cached sites list.
  const sites = useMemo(
    () => (sitesQ.data ?? []).filter((s) => user.role === 'SUPER_ADMIN' || user.siteIds.includes(s.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sitesQ.data, membershipKey],
  );
  // Effective selection is computed synchronously so stale site data never renders.
  const siteId = sites.some((s) => s.id === selectedId) ? selectedId : sites[0]?.id ?? '';

  // Account or membership change: drop all scoped registry caches.
  const lastMembership = useRef(membershipKey);
  useEffect(() => {
    if (lastMembership.current !== membershipKey) {
      lastMembership.current = membershipKey;
      const scoped = (q: { queryKey: readonly unknown[] }) => !['/api/me', '/api/public-config'].includes(String(q.queryKey[0]));
      setSiteIdRaw('');
      // Reset (not just remove) so active observers drop old data and refetch with new authority.
      qc.resetQueries({ predicate: scoped });
    }
  }, [membershipKey, qc]);


  // Clear data for sites no longer in view.
  useEffect(() => {
    qc.removeQueries({
      predicate: (q) => {
        const p = q.queryKey[1] as { siteId?: string } | undefined;
        return !!p && typeof p === 'object' && 'siteId' in p && p.siteId !== siteId;
      },
    });
  }, [siteId, qc]);

  const doSignOut = () =>
    signOut.mutate(undefined, {
      onError: (e) => setSignOutErr(`Sign-out failed: ${errInfo(e).message} You are still signed in.`),
      onSuccess: () => {
        setSignOutErr('');
        qc.cancelQueries();
        qc.clear();
        setSiteIdRaw('');
        navigate('/sign-in');
      },
    });

  const ctx: Ctx = {
    user,
    sites,
    siteId,
    setSiteId: setSiteIdRaw,
    sitesLoading: sitesQ.isLoading,
    sitesError: sitesQ.error,
    refetchSites: () => sitesQ.refetch(),
  };
  const nav = NAV.filter(([k]) => k !== 'accounts' || isSuper(user));
  const current = NAV.find(([k]) => k === section);
  const site = sites.find((s) => s.id === siteId);

  const pageKey = `${membershipKey}|${siteId}`;
  let page;
  if (section === '') page = <OverviewPage ctx={ctx} />;
  else if (section === 'live') page = <LivePage ctx={ctx} />;
  else if (section === 'sites') page = <SitesPage ctx={ctx} />;
  else if (section === 'workers') page = <WorkersPage ctx={ctx} />;
  else if (section === 'credentials') page = <CredentialsPage ctx={ctx} />;
  else if (section === 'settings') page = <SettingsPage ctx={ctx} />;
  else if (section === 'accounts') page = isSuper(user) ? <AccountsPage ctx={ctx} /> : <ErrorBox message="Accounts are managed by super administrators only." />;
  else return <NotFound />;

  return (
    <div className="min-h-[100dvh] bg-background md:flex">
      <aside className="flex flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-[100dvh] md:w-60 md:shrink-0">
        <div className="px-5 py-5"><Wordmark light /></div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:grid md:overflow-visible">
          {nav.map(([k, label, Icon]) => {
            const active = k === section;
            return (
              <Link
                key={k}
                href={k ? `/app/${k}` : '/app'}
                data-testid={`link-nav-${k || 'overview'}`}
                className={`flex items-center gap-3 whitespace-nowrap rounded-md px-3 py-2.5 text-sm transition-colors ${
                  active ? 'bg-sidebar-accent font-semibold text-white shadow-[inset_3px_0_0_hsl(var(--primary))]' : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden border-t border-sidebar-border p-5 text-xs md:block">
          <div className="mb-4 flex items-center gap-2 text-sidebar-foreground/50"><Cpu className="h-3.5 w-3.5" /> Hardware not connected</div>
          <div className="truncate font-semibold" data-testid="text-user-email">{user.email}</div>
          <div className="gk-label mt-1 text-sidebar-foreground/50" data-testid="text-user-role">{ROLE_LABEL[user.role]}</div>
          <button onClick={doSignOut} disabled={signOut.isPending} className="mt-4 flex items-center gap-2 text-sidebar-foreground/70 hover:text-white" data-testid="button-signout">
            <LogOut className="h-3.5 w-3.5" /> {signOut.isPending ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 border-b border-primary/20 bg-primary/[0.06] px-6 py-2 text-xs text-foreground/80 md:px-10" data-testid="banner-test-mode">
          <FlaskConical className="h-3.5 w-3.5 text-primary" />
          <span><b>Test registry.</b> Saved records are not worker presence. No scans, nearby tags or gate hardware are connected.</span>
        </div>
        <header className="flex flex-wrap items-end justify-between gap-4 px-6 pb-6 pt-8 md:px-10">
          <div>
            <p className="gk-label text-muted-foreground">{site ? `${site.code} · ${site.timezone}` : 'No site selected'}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{current?.[1]}</h1>
          </div>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="site-select">Site</label>
            <select
              id="site-select"
              value={siteId}
              onChange={(e) => setSiteIdRaw(e.target.value)}
              disabled={!sites.length}
              className="h-10 min-w-[220px] rounded-md border border-input bg-card px-3 text-sm font-semibold"
              data-testid="select-site"
            >
              {!sites.length && <option value="">No sites</option>}
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <Btn quiet className="md:hidden" onClick={doSignOut} aria-label="Sign out"><LogOut className="h-4 w-4" /></Btn>
          </div>
        </header>
        <main className="space-y-6 px-6 pb-16 md:px-10">
          {signOutErr && <ErrorBox message={signOutErr} />}
          <div key={pageKey} className="space-y-6">{page}</div>
        </main>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-[100dvh] md:flex" aria-busy="true">
      <div className="h-16 bg-sidebar md:h-auto md:w-60" />
      <div className="flex-1 space-y-4 p-10">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />)}
        </div>
      </div>
    </div>
  );
}
