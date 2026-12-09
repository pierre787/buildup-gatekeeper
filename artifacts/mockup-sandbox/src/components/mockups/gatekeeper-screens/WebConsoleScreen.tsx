import React, { useState } from "react";
import {
  LayoutDashboard,
  Activity,
  Users,
  ContactRound,
  Cpu,
  FlaskConical,
  Radio,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  Clock,
  Wifi,
  ArrowRight,
  BatteryMedium,
  BatteryWarning,
  Battery,
  Search,
} from "lucide-react";
import "./_group.css";

type Tab = "overview" | "passages" | "token-test";
type Lang = "en" | "fr";

interface PassageRow {
  id: string;
  time: string;
  worker: string;
  employer: string;
  method: "BLE E8" | "RFID 125 kHz";
  identifier: string;
  sequence: string;
  side: "INSIDE" | "OUTSIDE";
  battery: number | null;
}

const PASSAGES: PassageRow[] = [
  {
    id: "p1",
    time: "08:14:28.404",
    worker: "Marc-Antoine Gagnon",
    employer: "Béton Saint-Laurent",
    method: "BLE E8",
    identifier: "AC233FAA64FC",
    sequence: "A1 → B1",
    side: "INSIDE",
    battery: 87,
  },
  {
    id: "p2",
    time: "08:14:26.112",
    worker: "Émilie Bouchard",
    employer: "Électro-Nord Inc.",
    method: "BLE E8",
    identifier: "AC233FAA64F6",
    sequence: "A1 → B1",
    side: "INSIDE",
    battery: 92,
  },
  {
    id: "p3",
    time: "08:12:05.000",
    worker: "Karim Benali",
    employer: "Acier Rive-Sud",
    method: "RFID 125 kHz",
    identifier: "0004819203",
    sequence: "PDA-01 IN",
    side: "INSIDE",
    battery: null,
  },
  {
    id: "p4",
    time: "08:09:41.788",
    worker: "Patrick Lavoie",
    employer: "Plomberie Métro",
    method: "BLE E8",
    identifier: "AC233FAA64F9",
    sequence: "B1 → A1",
    side: "OUTSIDE",
    battery: 15,
  },
  {
    id: "p5",
    time: "08:06:19.205",
    worker: "Nadia Ouellet",
    employer: "Coffrage Québec",
    method: "BLE E8",
    identifier: "AC233FAA64E1",
    sequence: "A1 → B1",
    side: "INSIDE",
    battery: null,
  },
];

const GATEWAYS = [
  {
    role: "A1 · OUTSIDE",
    mac: "AC233FC0E22B",
    filter: "-45 dBm",
    status: "Online",
    lastSeen: "0.9s ago",
    testOnly: false,
  },
  {
    role: "B1 · INSIDE",
    mac: "AC233FC0E233",
    filter: "-45 dBm",
    status: "Online",
    lastSeen: "0.9s ago",
    testOnly: false,
  },
  {
    role: "C1 · TEST ONLY",
    mac: "G3-LAB-UNIT",
    filter: "-30 dBm",
    status: "Online",
    lastSeen: "1.2s ago",
    testOnly: true,
  },
];

function BatteryBadge({
  battery,
  method,
}: {
  battery: number | null;
  method: "BLE E8" | "RFID 125 kHz";
}) {
  if (method === "RFID 125 kHz") {
    return <span className="gk-mono text-xs text-zinc-400">—</span>;
  }
  if (battery === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-300/80">
        <Battery className="h-3 w-3 text-zinc-400" />
        UNKNOWN
      </span>
    );
  }
  if (battery <= 20) {
    return (
      <span className="gk-mono inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-bold text-[#FF0012] ring-1 ring-red-200">
        <BatteryWarning className="h-3.5 w-3.5" />
        {battery}% LOW
      </span>
    );
  }
  return (
    <span className="gk-mono inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <BatteryMedium className="h-3.5 w-3.5" />
      {battery}%
    </span>
  );
}

export function WebConsoleScreen() {
  const [tab, setTab] = useState<Tab>("overview");
  const [lang, setLang] = useState<Lang>("en");
  const [query, setQuery] = useState("");

  const filtered = PASSAGES.filter(
    (p) =>
      p.worker.toLowerCase().includes(query.toLowerCase()) ||
      p.identifier.toLowerCase().includes(query.toLowerCase()) ||
      p.employer.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="gk-screen flex min-h-screen w-full bg-[#F7F5F3] text-[#17191C]">
      {/* Dark Charcoal Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col bg-[#17191C] text-[#F7F5F3]">
        <div className="border-b border-white/10 px-5 py-4">
          <div className="gk-display flex items-center gap-1 text-2xl font-bold tracking-tight">
            <span>BuildUp</span>
            <span className="text-[#FF0012]">!</span>
          </div>
          <div className="gk-mono mt-0.5 text-[10px] tracking-[0.2em] text-zinc-400">
            GATEKEEPER EDGE CONSOLE
          </div>
        </div>

        {/* Site selector */}
        <div className="border-b border-white/10 px-4 py-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            {lang === "en" ? "Active Site" : "Chantier actif"}
          </div>
          <div className="mt-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white">
            Montréal — Site A
            <div className="gk-mono mt-0.5 text-[10px] font-normal text-zinc-400">
              America/Toronto · Pi 5 Local
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-1 px-3 py-4 text-sm">
          {(
            [
              ["overview", lang === "en" ? "Overview" : "Tableau de bord", LayoutDashboard],
              ["passages", lang === "en" ? "Live Passages" : "Passages en direct", Activity],
              ["token-test", lang === "en" ? "Token Test (C1)" : "Test jeton (C1)", FlaskConical],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium transition ${
                  active
                    ? "bg-[#FF0012] text-white"
                    : "text-zinc-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}

          <div className="my-3 border-t border-white/10 pt-3">
            {[
              [lang === "en" ? "Workers (118)" : "Travailleurs (118)", Users],
              [lang === "en" ? "Credentials" : "Identifiants", ContactRound],
              [lang === "en" ? "Gateways & Relay" : "Passerelles & Relais", Cpu],
            ].map(([label, Icon]) => {
              const IconComp = Icon as typeof Users;
              return (
                <div
                  key={label as string}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400"
                >
                  <IconComp className="h-4 w-4 shrink-0 text-zinc-500" />
                  <span>{label as string}</span>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Backup & Edge health */}
        <div className="border-t border-white/10 p-4 text-[11px]">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="flex items-center gap-1.5">
              <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
              USB Backup
            </span>
            <span className="gk-mono text-emerald-400">00:00 OK</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              Mosquitto LAN
            </span>
            <span className="gk-mono text-emerald-400">192.168.0.106</span>
          </div>
          <div className="gk-hazard-stripe mt-3 h-1.5 w-full rounded-full opacity-80" />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-[#DCD9D5] bg-white px-6 py-3.5">
          <div>
            <h1 className="gk-display text-lg font-bold text-[#17191C]">
              {tab === "overview"
                ? lang === "en"
                  ? "Site Access & Presence Overview"
                  : "Aperçu d’accès et présence chantier"
                : tab === "passages"
                  ? lang === "en"
                    ? "Live BLE & RFID Passage Log"
                    : "Journal des passages BLE et RFID"
                  : lang === "en"
                    ? "Indoor Token Test Station (G1-C1 · TEST_ONLY)"
                    : "Station de test jetons (G1-C1 · TEST SEULEMENT)"}
            </h1>
            <div className="mt-0.5 flex items-center gap-3 text-xs text-zinc-500">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                08:15:02 EST (America/Toronto)
              </span>
              <span>·</span>
              <span className="text-emerald-700 font-medium">
                Local-first Edge · Works offline
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300/80">
              {lang === "en" ? "Sample data preview" : "Aperçu données fictives"}
            </span>
            <div className="flex rounded-lg border border-zinc-300 bg-[#F7F5F3] p-0.5 text-xs font-bold">
              {(["fr", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`rounded-md px-2.5 py-1 uppercase transition ${
                    lang === code
                      ? "bg-[#17191C] text-white"
                      : "text-zinc-600 hover:text-black"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Body */}
        <main className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* KPI strip */}
          <div className="grid grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#DCD9D5] bg-white p-4">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <span>{lang === "en" ? "Workers On Site" : "Sur le chantier"}</span>
                <Users className="h-4 w-4 text-[#168A50]" />
              </div>
              <div className="gk-mono mt-2.5 text-4xl font-semibold text-[#17191C]">
                42
              </div>
              <div className="mt-1.5 text-xs text-emerald-700 font-medium">
                36 BLE E8 · 6 RFID 125 kHz
              </div>
            </div>

            <div className="rounded-xl border border-[#DCD9D5] bg-white p-4">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <span>{lang === "en" ? "Registered Workers" : "Travailleurs inscrits"}</span>
                <CreditCard className="h-4 w-4 text-zinc-500" />
              </div>
              <div className="gk-mono mt-2.5 text-4xl font-semibold text-[#17191C]">
                118
              </div>
              <div className="mt-1.5 text-xs text-zinc-500">
                100% assigned RFID / BLE
              </div>
            </div>

            <div className="rounded-xl border border-[#DCD9D5] bg-white p-4">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <span>{lang === "en" ? "BLE E8 Battery" : "Batteries BLE E8"}</span>
                <Radio className="h-4 w-4 text-[#FF0012]" />
              </div>
              <div className="gk-mono mt-2.5 text-4xl font-semibold text-[#17191C]">
                72<span className="text-lg text-zinc-400">/75</span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-[#FF0012]">
                3 tokens below 20% threshold
              </div>
            </div>

            <div className="rounded-xl border border-[#DCD9D5] bg-white p-4">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-500">
                <span>{lang === "en" ? "Gateways & Signal" : "Passerelles & Feu"}</span>
                <Cpu className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="gk-mono mt-2.5 text-4xl font-semibold text-[#17191C]">
                3<span className="text-lg text-zinc-400">/3</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-[#168A50]" />
                  A1 · B1 · C1 Online
                </span>
              </div>
            </div>
          </div>

          {tab === "token-test" ? (
            /* C1 Indoor Token Test Station */
            <div className="grid grid-cols-12 gap-5">
              <div className="col-span-7 rounded-xl border border-[#DCD9D5] bg-white p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                      G1-C1 TOUCH-RANGE DIAGNOSTICS
                    </div>
                    <h2 className="gk-display mt-1 text-xl font-bold">
                      Last Token Tested: AC233FAA64FC
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    PASS
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-[#F7F5F3] p-3">
                    <div className="text-[11px] font-semibold text-zinc-500">
                      Assigned Worker
                    </div>
                    <div className="mt-1 text-sm font-bold">Marc-Antoine Gagnon</div>
                    <div className="text-xs text-zinc-500">Béton Saint-Laurent</div>
                  </div>
                  <div className="rounded-lg bg-[#F7F5F3] p-3">
                    <div className="text-[11px] font-semibold text-zinc-500">
                      Decoded Battery
                    </div>
                    <div className="gk-mono mt-1 text-2xl font-bold text-emerald-700">
                      87%
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Model E8 · Min 20%
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#F7F5F3] p-3">
                    <div className="text-[11px] font-semibold text-zinc-500">
                      Diagnostic RSSI
                    </div>
                    <div className="gk-mono mt-1 text-2xl font-bold text-[#17191C]">
                      -23 dBm
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Gateway filter ≥ -30 dBm
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <strong>TEST_ONLY isolation enforced:</strong> Observations from
                  G1-C1 update token diagnostics only and never alter site occupancy
                  or trigger the gate green light.
                </div>
              </div>

              <div className="col-span-5 rounded-xl border border-[#DCD9D5] bg-white p-5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Battery Decoder Pipeline
                </div>
                <ul className="mt-3 space-y-2.5 text-xs text-zinc-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong>PC-RESI rawData (E8 / P1):</strong> Preserves Sabeah’s
                      hex byte offsets including 0% retention.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      <strong>Minew 0xFFE1 Info AD-Structure:</strong> Fallback
                      battery parser for renamed Minew tokens.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      <strong>iBeacon placeholder protection:</strong> iBeacon
                      frames with battery 0 map to BATTERY_UNKNOWN (no false alarm).
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            /* Overview & Passages two-column operational layout */
            <div className="grid grid-cols-12 gap-5">
              {/* Live Passages Table */}
              <div
                className={`${
                  tab === "passages" ? "col-span-12" : "col-span-8"
                } rounded-xl border border-[#DCD9D5] bg-white`}
              >
                <div className="flex items-center justify-between border-b border-[#EAE7E3] px-5 py-3.5">
                  <div>
                    <h2 className="gk-display text-sm font-bold uppercase tracking-wider text-[#17191C]">
                      {lang === "en"
                        ? "Recent Gate Passages (Latest Valid Timestamp)"
                        : "Passages récents (dernier horodatage valide)"}
                    </h2>
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        lang === "en" ? "Filter worker or MAC…" : "Filtrer nom ou MAC…"
                      }
                      className="rounded-lg border border-zinc-300 bg-[#F7F5F3] py-1.5 pl-8 pr-3 text-xs focus:border-[#FF0012] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EAE7E3] bg-[#FAF9F7] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th className="px-4 py-2.5">Time (EST)</th>
                        <th className="px-4 py-2.5">Worker</th>
                        <th className="px-4 py-2.5">Source / ID</th>
                        <th className="px-4 py-2.5">Sequence</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Battery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EDE9]">
                      {filtered.map((row) => (
                        <tr key={row.id} className="hover:bg-[#FAF9F7]">
                          <td className="gk-mono whitespace-nowrap px-4 py-3 text-[11px] text-zinc-600">
                            {row.time}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-[#17191C]">
                              {row.worker}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {row.employer}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[11px] font-semibold text-zinc-700">
                              {row.method}
                            </div>
                            <div className="gk-mono text-[10px] text-zinc-500">
                              {row.identifier}
                            </div>
                          </td>
                          <td className="gk-mono px-4 py-3 text-[11px] font-medium text-zinc-700">
                            {row.sequence}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                row.side === "INSIDE"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-zinc-200 text-zinc-700"
                              }`}
                            >
                              {row.side}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <BatteryBadge
                              battery={row.battery}
                              method={row.method}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right rail: Gateways + C1 quick card */}
              {tab === "overview" && (
                <div className="col-span-4 space-y-4">
                  <div className="rounded-xl border border-[#DCD9D5] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h2 className="gk-display text-xs font-bold uppercase tracking-wider text-zinc-600">
                        Minew G1 Gateways
                      </h2>
                      <span className="gk-mono text-[10px] text-emerald-700 font-semibold">
                        NTP SYNC OK
                      </span>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {GATEWAYS.map((gw) => (
                        <div
                          key={gw.role}
                          className="flex items-center justify-between rounded-lg border border-[#EAE7E3] bg-[#FAF9F7] px-3 py-2"
                        >
                          <div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#17191C]">
                              <span className="h-2 w-2 rounded-full bg-[#168A50]" />
                              {gw.role}
                            </div>
                            <div className="gk-mono text-[10px] text-zinc-500">
                              {gw.mac} · Filter {gw.filter}
                            </div>
                          </div>
                          <span className="gk-mono text-[10px] text-zinc-500">
                            {gw.lastSeen}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick C1 Token Test card */}
                  <div className="rounded-xl border border-[#DCD9D5] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h2 className="gk-display text-xs font-bold uppercase tracking-wider text-zinc-600">
                        C1 Token Test Station
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab("token-test")}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FF0012] hover:underline"
                      >
                        Open <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between rounded-lg bg-[#17191C] px-3.5 py-3 text-white">
                      <div>
                        <div className="gk-mono text-xs font-semibold">
                          AC233FAA64FC
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          Marc-Antoine Gagnon · E8
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="gk-mono text-lg font-bold text-emerald-400">
                          87%
                        </div>
                        <div className="text-[10px] font-bold text-emerald-300">
                          PASS
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
export default WebConsoleScreen;
