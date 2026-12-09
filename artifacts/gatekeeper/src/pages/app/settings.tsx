import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Timer, BatteryWarning, Radio, Trash2, Plus, Wifi, WifiOff } from 'lucide-react';
import { useUpdateSiteSettings, getListSitesQueryKey, type Site } from '@workspace/api-client-react';
import { Panel, Field, inputCls, Btn, Notice } from '@/components/gk';
import { errInfo, type FieldErrors } from '@/lib/gk';
import { useToast } from '@/hooks/use-toast';
import { type Ctx } from './shell';
import { NoSite } from './common';

const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`;

interface GatewayItem {
  id: string;
  mac: string;
  name: string;
  role: 'OUTSIDE' | 'INSIDE' | 'TEST_ONLY';
  online: boolean;
  lastSeenAt: string | null;
}

const LAB_GATEWAYS: Array<{ name: string; mac: string; role: 'OUTSIDE' | 'INSIDE' | 'TEST_ONLY' }> = [
  { name: 'G1 Entrée', mac: 'ac233fc0e22b', role: 'OUTSIDE' },
  { name: 'G2 Intérieur', mac: 'ac233fc0e233', role: 'INSIDE' },
  { name: 'G3 Test', mac: 'ac233fc0e245', role: 'TEST_ONLY' },
];

export function SettingsPage({ ctx }: { ctx: Ctx }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const update = useUpdateSiteSettings();
  const site = ctx.sites.find((s) => s.id === ctx.siteId);
  const canEdit = ctx.user.role === 'SUPER_ADMIN' || ctx.user.role === 'SITE_ADMIN';

  const [greenSec, setGreenSec] = useState(String(site?.greenLightResetSeconds ?? 2));
  const [lowBat, setLowBat] = useState(String(site?.lowBatteryAlarmPercent ?? 20));
  const [errs, setErrs] = useState<FieldErrors>({});
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [gwName, setGwName] = useState('');
  const [gwMac, setGwMac] = useState('');
  const [gwRole, setGwRole] = useState<'OUTSIDE' | 'INSIDE' | 'TEST_ONLY'>('OUTSIDE');
  const [gwMsg, setGwMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const gatewaysQ = useQuery<GatewayItem[]>({
    queryKey: ['site-gateways', ctx.siteId],
    enabled: !!ctx.siteId,
    refetchInterval: 5000,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/v1/sites/${ctx.siteId}/gateways`, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  });

  const addGatewayM = useMutation({
    mutationFn: async (payload: { name: string; mac: string; role: 'OUTSIDE' | 'INSIDE' | 'TEST_ONLY' }) => {
      const res = await fetch(`${API_BASE}/v1/sites/${ctx.siteId}/gateways`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || `HTTP ${res.status}`);
      return body as GatewayItem;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-gateways', ctx.siteId] });
      qc.invalidateQueries({ queryKey: ['site-live', ctx.siteId] });
      setGwName('');
      setGwMac('');
      setGwMsg({ kind: 'ok', text: 'Gateway saved.' });
    },
    onError: (e: Error) => setGwMsg({ kind: 'err', text: e.message }),
  });

  const deleteGatewayM = useMutation({
    mutationFn: async (gatewayId: string) => {
      const res = await fetch(`${API_BASE}/v1/sites/${ctx.siteId}/gateways/${gatewayId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-gateways', ctx.siteId] });
      qc.invalidateQueries({ queryKey: ['site-live', ctx.siteId] });
    },
  });

  const loadLabGateways = async () => {
    setGwMsg(null);
    try {
      for (const gw of LAB_GATEWAYS) {
        await addGatewayM.mutateAsync(gw);
      }
      setGwMsg({ kind: 'ok', text: 'Lab gateways G1 (OUTSIDE), G2 (INSIDE), and G3 (TEST_ONLY) registered.' });
    } catch (e) {
      setGwMsg({ kind: 'err', text: e instanceof Error ? e.message : 'Failed to load lab gateways.' });
    }
  };

  useEffect(() => {
    if (site) {
      setGreenSec(String(site.greenLightResetSeconds));
      setLowBat(String(site.lowBatteryAlarmPercent));
      setErrs({});
      setMsg(null);
    }
  }, [site?.id, site?.greenLightResetSeconds, site?.lowBatteryAlarmPercent]);

  if (!site) return <NoSite ctx={ctx} />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const g = Number(greenSec);
    const b = Number(lowBat);
    const fe: FieldErrors = {};
    if (!Number.isInteger(g) || g < 1 || g > 30) {
      fe.greenLightResetSeconds = 'Enter a whole number between 1 and 30 seconds.';
    }
    if (!Number.isInteger(b) || b < 5 || b > 50) {
      fe.lowBatteryAlarmPercent = 'Enter a whole number between 5% and 50%.';
    }
    setErrs(fe);
    setMsg(null);
    if (Object.keys(fe).length) return;

    update.mutate(
      {
        siteId: site.id,
        data: { greenLightResetSeconds: g, lowBatteryAlarmPercent: b },
      },
      {
        onSuccess: (saved) => {
          qc.setQueryData(getListSitesQueryKey(), (old: Site[] | undefined) =>
            (old ?? []).map((x) => (x.id === saved.id ? saved : x)),
          );
          qc.invalidateQueries({ queryKey: getListSitesQueryKey() });
          setMsg({
            kind: 'ok',
            text: `Saved: green-to-red reset ${saved.greenLightResetSeconds}s, low-battery alarm <= ${saved.lowBatteryAlarmPercent}%.`,
          });
          toast({
            title: 'Site settings saved',
            description: `Green reset ${saved.greenLightResetSeconds}s · Battery alarm <= ${saved.lowBatteryAlarmPercent}%`,
          });
        },
        onError: (err) => {
          const i = errInfo(err);
          setErrs(i.fields);
          setMsg({ kind: 'err', text: i.message });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <Panel
        title="Gate signal & battery settings"
        sub={`Applies to ${site.name} (${site.code}).`}
      >
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <Field
            label="Green-to-Red reset delay (seconds)"
            error={errs.greenLightResetSeconds}
            hint="Default: 2 seconds (allowed: 1–30 s). Relay 1 (Entrée) and Relay 2 (Sortie) stay green for this duration after the first token passes, then reset to red."
          >
            <div className="flex items-center gap-3">
              <Timer className="h-4 w-4 text-muted-foreground" />
              <input
                type="number"
                min={1}
                max={30}
                step={1}
                disabled={!canEdit || update.isPending}
                className={inputCls(errs.greenLightResetSeconds)}
                value={greenSec}
                onChange={(e) => setGreenSec(e.target.value)}
                data-testid="input-green-reset-seconds"
              />
            </div>
          </Field>

          <Field
            label="Low-battery alarm threshold (%)"
            error={errs.lowBatteryAlarmPercent}
            hint="Default: 20% (allowed: 5–50%). BLE tokens reporting at or below this percentage trigger a LOW_BATTERY alarm."
          >
            <div className="flex items-center gap-3">
              <BatteryWarning className="h-4 w-4 text-muted-foreground" />
              <input
                type="number"
                min={5}
                max={50}
                step={1}
                disabled={!canEdit || update.isPending}
                className={inputCls(errs.lowBatteryAlarmPercent)}
                value={lowBat}
                onChange={(e) => setLowBat(e.target.value)}
                data-testid="input-low-battery-percent"
              />
            </div>
          </Field>

          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

          {canEdit ? (
            <div>
              <Btn type="submit" disabled={update.isPending} data-testid="button-save-settings">
                {update.isPending ? 'Saving...' : 'Save settings'}
              </Btn>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Only site administrators or super administrators can modify site settings.
            </p>
          )}
        </form>
      </Panel>

      <Panel title="Current saved values">
        <dl className="space-y-4 text-sm">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <dt className="text-muted-foreground">Green-to-Red reset</dt>
            <dd className="font-mono text-lg font-semibold" data-testid="value-green-reset">
              {site.greenLightResetSeconds} s
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <dt className="text-muted-foreground">Low-battery alarm</dt>
            <dd className="font-mono text-lg font-semibold" data-testid="value-low-battery">
              &le; {site.lowBatteryAlarmPercent}%
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">Site time zone</dt>
            <dd className="font-mono text-xs">{site.timezone}</dd>
          </div>
        </dl>
      </Panel>
    </div>

    <Panel
      title="BLE Gateways (Minew G1)"
      sub="Register the MAC address and role of each Minew G1 gateway on this site."
    >
      <div className="space-y-5">
        {canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/40 p-3">
            <div className="text-xs text-muted-foreground">
              Quick lab preset: <b>G1</b> (ac233fc0e22b · OUTSIDE), <b>G2</b> (ac233fc0e233 · INSIDE), <b>G3</b> (ac233fc0e245 · TEST_ONLY)
            </div>
            <Btn type="button" quiet onClick={() => void loadLabGateways()} disabled={addGatewayM.isPending}>
              <Radio className="mr-1.5 h-3.5 w-3.5" /> Load Lab Gateways (G1/G2/G3)
            </Btn>
          </div>
        )}

        {canEdit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!gwName.trim() || !gwMac.trim()) return;
              addGatewayM.mutate({ name: gwName.trim(), mac: gwMac.trim(), role: gwRole });
            }}
            className="grid gap-3 sm:grid-cols-[1fr_1fr_160px_auto]"
          >
            <input
              type="text"
              placeholder="Name (e.g. G1 Entrée)"
              value={gwName}
              onChange={(e) => setGwName(e.target.value)}
              className={inputCls()}
            />
            <input
              type="text"
              placeholder="MAC (e.g. ac233fc0e22b)"
              value={gwMac}
              onChange={(e) => setGwMac(e.target.value)}
              className={`${inputCls()} font-mono`}
            />
            <select
              value={gwRole}
              onChange={(e) => setGwRole(e.target.value as 'OUTSIDE' | 'INSIDE' | 'TEST_ONLY')}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm font-semibold"
            >
              <option value="OUTSIDE">OUTSIDE (Entrée)</option>
              <option value="INSIDE">INSIDE (Intérieur)</option>
              <option value="TEST_ONLY">TEST_ONLY</option>
            </select>
            <Btn type="submit" disabled={addGatewayM.isPending || !gwName.trim() || !gwMac.trim()}>
              <Plus className="mr-1 h-4 w-4" /> Save
            </Btn>
          </form>
        )}

        {gwMsg && <Notice kind={gwMsg.kind}>{gwMsg.text}</Notice>}

        {!gatewaysQ.data?.length ? (
          <p className="text-sm text-muted-foreground">No BLE gateways registered for this site yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {gatewaysQ.data.map((g) => (
              <li key={g.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <div className="font-semibold">
                    {g.name}{' '}
                    <span className="ml-1.5 rounded bg-muted px-2 py-0.5 font-mono text-xs">{g.role}</span>
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">{g.mac}</div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${g.online ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                    {g.online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                    {g.online ? 'ONLINE' : 'WAITING'}
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => deleteGatewayM.mutate(g.id)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${g.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
    </div>
  );
}
