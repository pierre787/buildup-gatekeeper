import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Radio, ScanLine, Users, BatteryWarning, ArrowDownLeft, ArrowUpRight, Wifi, WifiOff, Tv } from 'lucide-react';
import { Panel, Btn, Notice } from '@/components/gk';
import { type Ctx } from './shell';
import { NoSite } from './common';

const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`;

interface LiveGateway {
  id: string;
  mac: string;
  name: string;
  role: 'OUTSIDE' | 'INSIDE' | 'TEST_ONLY';
  online: boolean;
  lastSeenAt: string | null;
}

interface LiveWorker {
  workerId: string;
  firstName: string;
  lastName: string;
  employer: string;
  employeeId?: string;
  lastSource: 'BLE' | 'RFID';
  lastDirection: 'IN' | 'OUT';
  lastIdentifier?: string;
  batteryPercent: number | null;
  lowBatteryAlarm: boolean;
  lastEventAt: string;
}

interface LiveEvent {
  id: string;
  workerName: string;
  employer: string;
  identifier?: string;
  source: 'BLE' | 'RFID';
  direction: 'IN' | 'OUT';
  gatewayMac?: string | null;
  batteryPercent: number | null;
  lowBatteryAlarm: boolean;
  occurredAt: string;
}

interface LiveSnapshot {
  site: {
    id: string;
    code: string;
    name: string;
    timezone: string;
    greenLightResetSeconds: number;
    lowBatteryAlarmPercent: number;
  };
  onSiteCount: number;
  totalWorkers: number;
  lowBatteryAlarmsCount: number;
  gateways: LiveGateway[];
  workersOnSite: LiveWorker[];
  recentEvents: LiveEvent[];
  serverTime: string;
}

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return iso;
  }
}

export function LivePage({ ctx }: { ctx: Ctx }) {
  const qc = useQueryClient();
  const site = ctx.sites.find((s) => s.id === ctx.siteId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [rfidInput, setRfidInput] = useState('');
  const [directionMode, setDirectionMode] = useState<'AUTO' | 'IN' | 'OUT'>('AUTO');
  const [scanResult, setScanResult] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const liveQ = useQuery<LiveSnapshot>({
    queryKey: ['site-live', ctx.siteId],
    enabled: !!ctx.siteId,
    refetchInterval: 2000,
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/v1/sites/${ctx.siteId}/live`, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  });

  const scanMutation = useMutation({
    mutationFn: async (identifier: string) => {
      const res = await fetch(`${API_BASE}/v1/sites/${ctx.siteId}/rfid-scan`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, direction: directionMode }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || `Scan rejected (HTTP ${res.status})`);
      return body as {
        direction: 'IN' | 'OUT';
        identifier: string;
        worker: { firstName: string; lastName: string; employer: string };
      };
    },
    onSuccess: (data) => {
      setRfidInput('');
      setScanResult({
        kind: 'ok',
        text: `${data.direction === 'IN' ? 'ENTRÉE (IN)' : 'SORTIE (OUT)'} — ${data.worker.firstName} ${data.worker.lastName} (${data.worker.employer}) · RFID ${data.identifier}`,
      });
      qc.invalidateQueries({ queryKey: ['site-live', ctx.siteId] });
      inputRef.current?.focus();
    },
    onError: (err: Error) => {
      setRfidInput('');
      setScanResult({ kind: 'err', text: err.message });
      inputRef.current?.focus();
    },
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, [ctx.siteId]);

  if (!site) return <NoSite ctx={ctx} />;

  const data = liveQ.data;
  const canScan = ['SUPER_ADMIN', 'SITE_ADMIN', 'SUPERVISOR', 'GATE_OPERATOR'].includes(ctx.user.role);

  const onScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = rfidInput.trim();
    if (!cleaned || scanMutation.isPending) return;
    scanMutation.mutate(cleaned);
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            On Site Now <Users className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 font-mono text-4xl font-extrabold" data-testid="live-onsite-count">
            {data?.onSiteCount ?? 0}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">of {data?.totalWorkers ?? 0} enrolled workers</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Gateways Online <Radio className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 font-mono text-4xl font-extrabold">
            {data ? data.gateways.filter((g) => g.online).length : 0} / {data?.gateways.length ?? 0}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Minew G1 MQTT heartbeat</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Low Battery (&le; {site.lowBatteryAlarmPercent}%) <BatteryWarning className="h-4 w-4 text-amber-500" />
          </div>
          <div className={`mt-2 font-mono text-4xl font-extrabold ${(data?.lowBatteryAlarmsCount ?? 0) > 0 ? 'text-amber-500' : ''}`}>
            {data?.lowBatteryAlarmsCount ?? 0}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Active BLE token alarms</p>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            TV Wall Kiosk <Tv className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Green reset: <b>{site.greenLightResetSeconds}s</b> · Auto-refresh 2s
          </p>
          <a
            href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}/live-tv?siteCode=${encodeURIComponent(site.code)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-md bg-secondary px-3 py-2 text-xs font-bold text-secondary-foreground hover:opacity-90"
          >
            <Tv className="h-3.5 w-3.5" /> Open Live TV Board
          </a>
        </div>
      </div>

      {/* USB RFID HID Scanner + Gateway Status */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Panel
          title="USB RFID Reader (HID Keyboard)"
          sub="Click inside the box and tap a 10-digit 125 kHz card (e.g. 000xxxxxxx). Leading zeros are preserved."
        >
          <form onSubmit={onScanSubmit} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <ScanLine className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  ref={inputRef}
                  type="text"
                  value={rfidInput}
                  onChange={(e) => setRfidInput(e.target.value)}
                  disabled={!canScan || scanMutation.isPending}
                  placeholder="Tap RFID card (000xxxxxxx) + Enter..."
                  className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 font-mono text-sm"
                  data-testid="input-rfid-live-scan"
                />
              </div>
              <select
                value={directionMode}
                onChange={(e) => setDirectionMode(e.target.value as 'AUTO' | 'IN' | 'OUT')}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm font-semibold"
              >
                <option value="AUTO">Auto toggle (IN/OUT)</option>
                <option value="IN">Force IN</option>
                <option value="OUT">Force OUT</option>
              </select>
              <Btn type="submit" disabled={!canScan || scanMutation.isPending || !rfidInput.trim()}>
                {scanMutation.isPending ? 'Recording...' : 'Record scan'}
              </Btn>
            </div>
            {scanResult && <Notice kind={scanResult.kind}>{scanResult.text}</Notice>}
          </form>
        </Panel>

        <Panel title="BLE Gateways (Minew G1)" sub="Configure MACs & roles in Settings.">
          {!data?.gateways.length ? (
            <p className="text-sm text-muted-foreground">No gateways registered yet. Add G1/G2/G3 in Settings.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.gateways.map((g) => (
                <li key={g.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <div>
                    <div className="font-semibold">{g.name} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{g.role}</span></div>
                    <div className="font-mono text-xs text-muted-foreground">{g.mac}</div>
                  </div>
                  <div className={`flex items-center gap-1.5 text-xs font-semibold ${g.online ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                    {g.online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                    {g.online ? 'ONLINE' : g.lastSeenAt ? `Last ${fmtTime(g.lastSeenAt)}` : 'WAITING'}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Live On-Site Workers + Recent Passages */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={`Workers Currently On Site (${data?.onSiteCount ?? 0})`}>
          {!data?.workersOnSite.length ? (
            <p className="text-sm text-muted-foreground">No workers currently checked in.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Worker</th>
                    <th className="py-2 pr-3">Employer</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Battery</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.workersOnSite.map((w) => (
                    <tr key={w.workerId}>
                      <td className="py-2.5 pr-3 font-semibold">{w.firstName} {w.lastName}</td>
                      <td className="py-2.5 pr-3 text-muted-foreground">{w.employer}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">{w.lastSource}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs">
                        {w.batteryPercent !== null ? (
                          <span className={w.lowBatteryAlarm ? 'font-bold text-amber-600' : ''}>
                            {w.batteryPercent}%{w.lowBatteryAlarm ? ' LOW' : ''}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-muted-foreground">{fmtTime(w.lastEventAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Live Passage Log (BLE & RFID)">
          {!data?.recentEvents.length ? (
            <p className="text-sm text-muted-foreground">No passages recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {data.recentEvents.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-2.5">
                    {ev.direction === 'IN' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700">
                        <ArrowDownLeft className="h-3.5 w-3.5" /> IN
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-bold text-sky-700">
                        <ArrowUpRight className="h-3.5 w-3.5" /> OUT
                      </span>
                    )}
                    <div>
                      <div className="font-semibold">{ev.workerName}</div>
                      <div className="text-xs text-muted-foreground">
                        {ev.employer || 'Unassigned'} · {ev.source}
                        {ev.batteryPercent !== null ? ` · Bat ${ev.batteryPercent}%` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">{fmtTime(ev.occurredAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
