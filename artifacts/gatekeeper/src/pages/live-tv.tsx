import { useEffect, useState } from 'react';
import { useSearch } from 'wouter';
import { Users, Radio, BatteryWarning, ArrowDownLeft, ArrowUpRight, Wifi, WifiOff } from 'lucide-react';

const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api`;

interface TvSnapshot {
  site: {
    id: string;
    code: string;
    name: string;
    timezone: string;
    greenLightResetSeconds: number;
    lowBatteryAlarmPercent: number;
  } | null;
  onSiteCount: number;
  totalWorkers: number;
  lowBatteryAlarmsCount: number;
  gateways: Array<{
    id: string;
    mac: string;
    name: string;
    role: string;
    online: boolean;
    lastSeenAt: string | null;
  }>;
  workersOnSite: Array<{
    workerId: string;
    firstName: string;
    lastName: string;
    employer: string;
    lastSource: string;
    batteryPercent: number | null;
    lowBatteryAlarm: boolean;
    lastEventAt: string;
  }>;
  recentEvents: Array<{
    id: string;
    workerName: string;
    employer: string;
    source: string;
    direction: 'IN' | 'OUT';
    batteryPercent: number | null;
    lowBatteryAlarm: boolean;
    occurredAt: string;
  }>;
  serverTime: string;
}

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return iso;
  }
}

export default function LiveTvPage() {
  const search = useSearch();
  const siteCode = new URLSearchParams(search).get('siteCode') || '';
  const [data, setData] = useState<TvSnapshot | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const qs = siteCode ? `?siteCode=${encodeURIComponent(siteCode)}` : '';
        const res = await fetch(`${API_BASE}/tv/live${qs}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as TvSnapshot;
        if (active) {
          setData(json);
          setOffline(false);
        }
      } catch {
        if (active) setOffline(true);
      }
    };
    void load();
    const timer = setInterval(() => void load(), 2000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [siteCode]);

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 p-6 md:p-8 flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <span className="inline-block h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-amber-400">BuildUp! GateKeeper Edge · LIVE</span>
          </div>
          <h1 className="mt-1 text-3xl md:text-4xl font-extrabold tracking-tight">
            {data?.site ? `${data.site.name} (${data.site.code})` : 'Waiting for site setup...'}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          {offline ? (
            <span className="rounded-md bg-red-500/20 px-3 py-1.5 font-mono text-xs font-bold text-red-300">API DISCONNECTED</span>
          ) : (
            <span className="rounded-md bg-zinc-900 border border-zinc-800 px-3 py-1.5 font-mono text-sm text-zinc-300">
              {data?.serverTime ? fmtTime(data.serverTime) : '--:--:--'}
            </span>
          )}
        </div>
      </header>

      {/* Top KPI Strip */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-400">
            Workers On Site <Users className="h-5 w-5 text-emerald-400" />
          </div>
          <div className="mt-3 font-mono text-6xl font-black text-emerald-400">{data?.onSiteCount ?? 0}</div>
          <div className="mt-2 text-sm text-zinc-400">Enrolled total: {data?.totalWorkers ?? 0}</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-400">
            BLE Gateways <Radio className="h-5 w-5 text-amber-400" />
          </div>
          <div className="mt-3 space-y-2">
            {!data?.gateways.length ? (
              <div className="text-sm text-zinc-500">No gateways configured</div>
            ) : (
              data.gateways.map((g) => (
                <div key={g.id} className="flex items-center justify-between text-sm">
                  <span className="font-semibold">{g.name} <span className="font-mono text-xs text-zinc-500">({g.role})</span></span>
                  <span className={`inline-flex items-center gap-1 font-mono text-xs font-bold ${g.online ? 'text-emerald-400' : 'text-zinc-500'}`}>
                    {g.online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                    {g.online ? 'ONLINE' : 'OFFLINE'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-zinc-400">
            Low Battery Alarms <BatteryWarning className="h-5 w-5 text-amber-400" />
          </div>
          <div className={`mt-3 font-mono text-6xl font-black ${(data?.lowBatteryAlarmsCount ?? 0) > 0 ? 'text-amber-400' : 'text-zinc-300'}`}>
            {data?.lowBatteryAlarmsCount ?? 0}
          </div>
          <div className="mt-2 text-sm text-zinc-400">
            Threshold: &le; {data?.site?.lowBatteryAlarmPercent ?? 20}% · Green reset: {data?.site?.greenLightResetSeconds ?? 2}s
          </div>
        </div>
      </section>

      {/* Main 2-column live tables */}
      <section className="grid flex-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Currently On Site</h2>
          {!data?.workersOnSite.length ? (
            <p className="mt-6 text-zinc-500">No workers checked in yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-zinc-800">
              {data.workersOnSite.map((w) => (
                <li key={w.workerId} className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-lg font-bold">{w.firstName} {w.lastName}</div>
                    <div className="text-sm text-zinc-400">{w.employer}</div>
                  </div>
                  <div className="text-right font-mono text-sm">
                    <div className="text-emerald-400">{w.lastSource} · {fmtTime(w.lastEventAt)}</div>
                    {w.batteryPercent !== null && (
                      <div className={w.lowBatteryAlarm ? 'text-amber-400 font-bold' : 'text-zinc-400'}>
                        BAT {w.batteryPercent}%{w.lowBatteryAlarm ? ' ⚠' : ''}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Recent Gate Activity</h2>
          {!data?.recentEvents.length ? (
            <p className="mt-6 text-zinc-500">Waiting for BLE or RFID passages...</p>
          ) : (
            <ul className="mt-4 divide-y divide-zinc-800">
              {data.recentEvents.map((ev) => (
                <li key={ev.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    {ev.direction === 'IN' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                        <ArrowDownLeft className="h-4 w-4" /> IN
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2.5 py-1 font-mono text-xs font-bold text-sky-300">
                        <ArrowUpRight className="h-4 w-4" /> OUT
                      </span>
                    )}
                    <div>
                      <div className="text-base font-bold">{ev.workerName}</div>
                      <div className="text-xs text-zinc-400">
                        {ev.employer || 'Unassigned'} · {ev.source}
                        {ev.batteryPercent !== null ? ` · Bat ${ev.batteryPercent}%` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-sm text-zinc-400">{fmtTime(ev.occurredAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
