import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, Settings2, Cpu, KeyRound } from 'lucide-react';
import {
  useGetPublicConfig,
  useGetCurrentUser,
  useSignInGoogle,
  getGetCurrentUserQueryKey,
} from '@workspace/api-client-react';
import { Wordmark, ErrorBox, Btn } from '@/components/gk';
import { errInfo } from '@/lib/gk';

const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`;

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  disableAutoSelect?: () => void;
};
declare global {
  interface Window { google?: { accounts?: { id?: GoogleId } } }
}

let gsiPromise: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiPromise) return gsiPromise;
  gsiPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.id = 'google-gsi';
    const fail = () => {
      gsiPromise = null;
      s.remove();
      reject(new Error('gsi'));
    };
    s.onload = () => (window.google?.accounts?.id ? resolve() : fail());
    s.onerror = fail;
    document.head.appendChild(s);
  });
  return gsiPromise;
}
let initializedFor = '';
// The GSI callback is registered once globally; it delegates to whichever sign-in screen is mounted.
let activeHandler: ((credential?: string) => void) | null = null;

export default function SignIn() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const reason = new URLSearchParams(search).get('reason');
  const qc = useQueryClient();
  const config = useGetPublicConfig({ query: { queryKey: ['/api/public-config'], retry: 1 } });
  const modesQ = useQuery<{ googleConfigured: boolean; localConfigured: boolean }>({
    queryKey: ['/api/auth/modes'],
    retry: 1,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/auth/modes`);
      if (!res.ok) return { googleConfigured: false, localConfigured: false };
      return res.json();
    },
  });
  const me = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey(), retry: false } });
  const signIn = useSignInGoogle();
  const signInRef = useRef(signIn.mutate);
  signInRef.current = signIn.mutate;
  const btnRef = useRef<HTMLDivElement>(null);
  const [scriptState, setScriptState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [attempt, setAttempt] = useState(0);
  const [authError, setAuthError] = useState('');
  const [localEmail, setLocalEmail] = useState('');
  const [localPassword, setLocalPassword] = useState('');
  const [localPending, setLocalPending] = useState(false);

  const submitLocal = async (e: FormEvent) => {
    e.preventDefault();
    if (!localEmail.trim() || !localPassword) return;
    setAuthError('');
    setLocalPending(true);
    try {
      const res = await fetch(`${API_BASE}/auth/local/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: localEmail.trim(), password: localPassword }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(body.message || 'Invalid email or password.');
        return;
      }
      qc.clear();
      qc.setQueryData(getGetCurrentUserQueryKey(), body);
      navigate('/app/live');
    } catch {
      setAuthError('Could not reach GateKeeper server.');
    } finally {
      setLocalPending(false);
    }
  };

  useEffect(() => {
    if (me.data) navigate('/app');
  }, [me.data, navigate]);

  useEffect(() => {
    let mounted = true;
    const handler = (credential?: string) => {
      if (!mounted) return;
      if (!credential) {
        setAuthError('Google did not return a credential. Please try again.');
        return;
      }
      setAuthError('');
      signInRef.current(
        { data: { credential } },
        {
          onSuccess: (user) => {
            if (!mounted) return;
            qc.clear();
            qc.setQueryData(getGetCurrentUserQueryKey(), user);
            navigate('/app');
          },
          onError: (e) => {
            if (!mounted) return;
            const info = errInfo(e);
            if (info.status === 403)
              setAuthError('This Google account is not approved for GateKeeper. Ask a super administrator to approve your email address.');
            else if (info.status === 401)
              setAuthError('Google could not verify this sign-in. The credential may have expired; please try again.');
            else if (info.status === 503) setAuthError('Sign-in is not configured on the server yet.');
            else setAuthError(info.message);
          },
        },
      );
    };
    activeHandler = handler;
    return () => {
      mounted = false;
      if (activeHandler === handler) activeHandler = null;
    };
  }, [navigate, qc]);

  const clientId = config.data?.configured ? config.data.googleClientId : '';

  useEffect(() => {
    if (!clientId) return;
    let live = true;
    setScriptState('loading');
    loadGsi()
      .then(() => {
        if (!live) return;
        const gid = window.google!.accounts!.id!;
        if (initializedFor !== clientId) {
          gid.initialize({ client_id: clientId, callback: (r) => activeHandler?.(r.credential) });
          initializedFor = clientId;
        }
        if (btnRef.current) {
          btnRef.current.innerHTML = '';
          gid.renderButton(btnRef.current, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: 300 });
        }
        setScriptState('ready');
      })
      .catch(() => live && setScriptState('error'));
    return () => {
      live = false;
    };
  }, [clientId, attempt]);

  const env = config.data?.environment;

  return (
    <div className="grid min-h-[100dvh] bg-background md:grid-cols-[1fr_minmax(0,520px)]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground md:flex md:flex-col">
        <Wordmark light />
        <div className="mt-auto max-w-md">
          <p className="gk-label text-primary">Lab preparation</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight">Site registry for the people who run the gate.</h1>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-foreground/60">
            Enroll workers and assign RFID cards or BLE tags ahead of hardware installation. Everything saved here is test registry data. It does not show who is on site.
          </p>
          <div className="mt-8 flex items-center gap-2 text-xs text-sidebar-foreground/50">
            <Cpu className="h-4 w-4" /> Gate hardware: not connected
          </div>
        </div>
        <div className="gk-hazard absolute bottom-0 left-0 h-2 w-full" />
      </aside>

      <main className="flex flex-col justify-center px-6 py-12 md:px-14">
        <div className="md:hidden mb-10"><Wordmark /></div>
        <p className="gk-label text-muted-foreground">Sign in {env ? `· ${env.toLowerCase()}` : ''}</p>
        <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Approved accounts only</h2>
        <p className="mt-2 text-sm text-muted-foreground">Use the Google account a super administrator approved for you. There is no public sign-up.</p>

        <div className="mt-8 space-y-4">
          {reason === 'expired' && (
            <div className="rounded-md border border-border bg-muted p-3 text-sm" data-testid="status-expired">
              Your session ended. Sign in again to continue.
            </div>
          )}

          {config.isLoading ? (
            <div className="h-11 w-[300px] animate-pulse rounded bg-muted" />
          ) : config.isError ? (
            <ErrorBox message={`Could not load sign-in configuration. ${errInfo(config.error).message}`} onRetry={() => config.refetch()} />
          ) : !config.data?.configured && !modesQ.data?.localConfigured ? (
            <div className="rounded-lg border-2 border-dashed border-foreground/20 p-5" data-testid="status-setup-required">
              <div className="flex items-center gap-2 font-bold"><Settings2 className="h-4 w-4 text-primary" /> Setup required</div>
              <p className="mt-2 text-sm text-muted-foreground">
                Sign-in is not configured on this server yet. Configure local Edge admin credentials (LOCAL_ADMIN_EMAIL / LOCAL_ADMIN_PASSWORD) or Google sign-in before signing in.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {modesQ.data?.localConfigured && (
                <form onSubmit={submitLocal} className="space-y-3 rounded-lg border border-border bg-card p-5" data-testid="form-local-signin">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <KeyRound className="h-4 w-4 text-primary" /> Local Edge Sign-In (Offline-Ready)
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground" htmlFor="local-email">Email</label>
                    <input
                      id="local-email"
                      type="email"
                      required
                      value={localEmail}
                      onChange={(e) => setLocalEmail(e.target.value)}
                      placeholder="admin@gatekeeper.local"
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      data-testid="input-local-email"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground" htmlFor="local-password">Password</label>
                    <input
                      id="local-password"
                      type="password"
                      required
                      value={localPassword}
                      onChange={(e) => setLocalPassword(e.target.value)}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      data-testid="input-local-password"
                    />
                  </div>
                  <Btn type="submit" disabled={localPending} className="w-full" data-testid="button-local-signin">
                    {localPending ? 'Signing in...' : 'Sign in locally'}
                  </Btn>
                </form>
              )}

              {config.data?.configured && (
                <div className="space-y-3">
                  <div ref={btnRef} className="min-h-[44px]" data-testid="button-google-signin" />
                  {scriptState === 'loading' && <div className="h-11 w-[300px] animate-pulse rounded bg-muted" />}
                  {scriptState === 'error' && (
                    <ErrorBox message="Could not load Google sign-in. Check your network or content blockers." onRetry={() => setAttempt((a) => a + 1)} />
                  )}
                  {signIn.isPending && <p className="text-sm text-muted-foreground" role="status">Verifying with GateKeeper...</p>}
                </div>
              )}
            </div>
          )}

          {authError && (
            <div role="alert" className="flex gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm" data-testid="status-auth-error">
              <ShieldAlert className="h-4 w-4 shrink-0 text-destructive" />
              <div>{authError}</div>
            </div>
          )}
        </div>

        <div className="mt-12 flex gap-3">
          <a href={import.meta.env.BASE_URL} className="text-sm font-semibold text-muted-foreground hover:text-foreground" data-testid="link-launcher">Back to launcher</a>
        </div>
        {me.isError && errInfo(me.error).network && (
          <div className="mt-4"><Btn quiet onClick={() => me.refetch()}>Retry connection</Btn></div>
        )}
      </main>
    </div>
  );
}
