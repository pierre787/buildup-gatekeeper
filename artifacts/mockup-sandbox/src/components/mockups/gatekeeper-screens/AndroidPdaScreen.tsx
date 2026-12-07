import React, { useState } from "react";
import {
  Wifi,
  ArrowRightToLine,
  ArrowLeftFromLine,
  ScanLine,
  UserPlus,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Radio,
  ShieldCheck,
  BatteryCharging,
} from "lucide-react";
import "./_group.css";

type Lang = "en" | "fr";
type Direction = "IN" | "OUT";
type ViewMode = "scan" | "enroll";

const COPY = {
  en: {
    site: "Montréal — Site A",
    wifi: "Wi-Fi: Gatekeeper · Pi 5 Local",
    choose: "SELECT PASSAGE DIRECTION",
    inLabel: "IN",
    inSub: "Site Entry",
    outLabel: "OUT",
    outSub: "Site Exit",
    ready: "Ready to scan 125 kHz RFID card",
    tapHint: "Hold worker badge against PDA reader",
    currentStatus: "Current status",
    inside: "INSIDE",
    outside: "OUTSIDE",
    scanBtn: "Simulate 125 kHz RFID Scan",
    enrollBtn: "Register New Worker",
    backBtn: "Back to RFID Scan",
    okIn: "ENTRY RECORDED · GREEN 5s",
    okOut: "EXIT RECORDED · GREEN 5s",
    wrongDir: "WRONG DIRECTION · CHECK STATUS",
    lastScan: "LAST WORKER SCANNED",
    enrollTitle: "New Worker Enrollment",
    saveEnroll: "Save Worker & Bind Card",
    savedEnroll: "Worker enrolled (preview)",
    notice: "UI Preview · Sample data — no live hardware scan",
    fields: {
      first: "First name",
      last: "Last name",
      employer: "Employer / Trade",
      empId: "Employee ID",
      emergency: "Emergency contact",
      phone: "Emergency phone",
      card: "125 kHz RFID Card ID",
    },
  },
  fr: {
    site: "Montréal — Chantier A",
    wifi: "Wi-Fi : Gatekeeper · Pi 5 Local",
    choose: "CHOISIR LE SENS DU PASSAGE",
    inLabel: "ENTRÉE",
    inSub: "Accès chantier",
    outLabel: "SORTIE",
    outSub: "Départ chantier",
    ready: "Prêt à lire la carte RFID 125 kHz",
    tapHint: "Approcher la carte du lecteur PDA",
    currentStatus: "Statut actuel",
    inside: "À L’INTÉRIEUR",
    outside: "À L’EXTÉRIEUR",
    scanBtn: "Simuler une lecture RFID 125 kHz",
    enrollBtn: "Inscrire un travailleur",
    backBtn: "Retour à la lecture RFID",
    okIn: "ENTRÉE ENREGISTRÉE · VERT 5s",
    okOut: "SORTIE ENREGISTRÉE · VERT 5s",
    wrongDir: "MAUVAIS SENS · VÉRIFIER LE STATUT",
    lastScan: "DERNIER TRAVAILLEUR LU",
    enrollTitle: "Inscription d’un travailleur",
    saveEnroll: "Enregistrer et lier la carte",
    savedEnroll: "Travailleur inscrit (aperçu)",
    notice: "Aperçu UI · Données fictives — aucune lecture réelle",
    fields: {
      first: "Prénom",
      last: "Nom",
      employer: "Employeur / Métier",
      empId: "No d’employé",
      emergency: "Contact d’urgence",
      phone: "Téléphone d’urgence",
      card: "No de carte RFID 125 kHz",
    },
  },
} as const;

export function AndroidPdaScreen() {
  const [lang, setLang] = useState<Lang>("en");
  const [direction, setDirection] = useState<Direction>("IN");
  const [inside, setInside] = useState(false);
  const [view, setView] = useState<ViewMode>("scan");
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [lastTime, setLastTime] = useState("08:14:22");
  const [form, setForm] = useState({
    first: "Jean-Luc",
    last: "Tremblay",
    employer: "Électro-Nord Inc.",
    empId: "EMP-0189",
    emergency: "Sophie Tremblay",
    phone: "514-555-0194",
    card: "0004819205",
  });

  const t = COPY[lang];

  const handleScan = () => {
    const valid = (direction === "IN" && !inside) || (direction === "OUT" && inside);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    setLastTime(`${hh}:${mm}:${ss}`);
    if (valid) {
      setInside(direction === "IN");
      setBanner({ kind: "ok", text: direction === "IN" ? t.okIn : t.okOut });
    } else {
      setBanner({ kind: "err", text: t.wrongDir });
    }
  };

  return (
    <div className="gk-screen flex min-h-screen w-full flex-col bg-[#1A1C1F] text-white select-none">
      {/* Android status bar */}
      <div className="flex items-center justify-between bg-[#121316] px-4 py-1.5 text-[11px] text-zinc-400">
        <span className="gk-mono font-medium text-zinc-200">08:15</span>
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1 text-emerald-400">
            <Wifi className="h-3.5 w-3.5" />
            <span className="gk-mono text-[10px]">LAN</span>
          </span>
          <span className="flex items-center gap-1 text-zinc-300">
            <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
            <span className="gk-mono text-[10px]">94%</span>
          </span>
        </div>
      </div>

      {/* App header */}
      <div className="border-b border-zinc-800 bg-[#202226] px-4 py-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="gk-display flex items-center gap-1.5 text-2xl font-bold tracking-tight">
              <span>BuildUp</span>
              <span className="text-[#FF0012]">!</span>
            </div>
            <div className="gk-mono text-[10px] tracking-[0.2em] text-zinc-400">
              GATEKEEPER PDA · 125 kHz
            </div>
          </div>

          <div className="flex rounded-lg border border-zinc-700 bg-[#15171A] p-0.5 text-xs font-bold">
            {(["fr", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setLang(code);
                  setBanner(null);
                }}
                className={`rounded-md px-2.5 py-1 uppercase transition-colors ${
                  lang === code
                    ? "bg-[#FF0012] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between rounded-md bg-[#16181B] px-2.5 py-1.5 text-[11px]">
          <span className="font-semibold text-zinc-200">{t.site}</span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {t.wifi}
          </span>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col gap-3.5 p-4">
        {view === "scan" ? (
          <>
            <div className="text-[11px] font-bold tracking-[0.14em] text-zinc-400">
              {t.choose}
            </div>

            {/* Giant glove-friendly IN / OUT buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setDirection("IN");
                  setBanner(null);
                }}
                className={`flex h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 transition-all active:scale-[0.98] ${
                  direction === "IN"
                    ? "border-emerald-400 bg-[#168A50] text-white shadow-lg shadow-emerald-950/50"
                    : "border-zinc-700 bg-[#2A2D32] text-zinc-300 hover:bg-[#32363C]"
                }`}
              >
                <ArrowRightToLine className="h-7 w-7" />
                <span className="gk-display text-xl font-bold tracking-wide">
                  {t.inLabel}
                </span>
                <span className="text-[11px] opacity-85">{t.inSub}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDirection("OUT");
                  setBanner(null);
                }}
                className={`flex h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 transition-all active:scale-[0.98] ${
                  direction === "OUT"
                    ? "border-red-400 bg-[#FF0012] text-white shadow-lg shadow-red-950/50"
                    : "border-zinc-700 bg-[#2A2D32] text-zinc-300 hover:bg-[#32363C]"
                }`}
              >
                <ArrowLeftFromLine className="h-7 w-7" />
                <span className="gk-display text-xl font-bold tracking-wide">
                  {t.outLabel}
                </span>
                <span className="text-[11px] opacity-85">{t.outSub}</span>
              </button>
            </div>

            {/* RFID Scan Reader Panel */}
            <div className="rounded-2xl border border-zinc-700/80 bg-[#26292E] p-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1A1C1F] ring-1 ring-zinc-700">
                <ScanLine className="h-8 w-8 text-[#FF0012]" />
              </div>
              <div className="mt-2.5 text-base font-bold text-white">{t.ready}</div>
              <div className="mt-0.5 text-xs text-zinc-400">{t.tapHint}</div>

              {/* Last worker status */}
              <div className="mt-3.5 rounded-xl border border-zinc-700/70 bg-[#1B1D21] p-3 text-left">
                <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-zinc-400">
                  <span>{t.lastScan}</span>
                  <span className="gk-mono text-zinc-500">{lastTime}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Marc-Antoine Gagnon
                    </div>
                    <div className="gk-mono text-[11px] text-zinc-400">
                      EMP-0142 · RFID 0004819203
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide ${
                      inside
                        ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                        : "bg-zinc-700/70 text-zinc-300 ring-1 ring-zinc-600"
                    }`}
                  >
                    {inside ? t.inside : t.outside}
                  </span>
                </div>
              </div>
            </div>

            {/* Result Banner */}
            {banner && (
              <div
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm font-bold ${
                  banner.kind === "ok"
                    ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50"
                    : "bg-red-500/20 text-red-300 ring-1 ring-red-500/50"
                }`}
              >
                {banner.kind === "ok" ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                )}
                <span>{banner.text}</span>
              </div>
            )}

            {/* Primary Scan Action */}
            <button
              type="button"
              onClick={handleScan}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#FF0012] px-4 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#e00010] active:scale-[0.99]"
            >
              <Radio className="h-4 w-4" />
              {t.scanBtn}
            </button>

            {/* Enroll button */}
            <button
              type="button"
              onClick={() => {
                setView("enroll");
                setBanner(null);
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-zinc-600 bg-[#23252A] px-4 text-sm font-semibold text-zinc-100 transition hover:bg-[#2C2F36]"
            >
              <UserPlus className="h-4 w-4 text-zinc-300" />
              {t.enrollBtn}
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div className="gk-display text-lg font-bold">{t.enrollTitle}</div>
              <button
                type="button"
                onClick={() => {
                  setView("scan");
                  setBanner(null);
                }}
                className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-[#26292E] px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t.backBtn}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ["first", false],
                  ["last", false],
                  ["employer", true],
                  ["empId", false],
                  ["card", false],
                  ["emergency", true],
                  ["phone", true],
                ] as const
              ).map(([key, full]) => (
                <label
                  key={key}
                  className={`flex flex-col gap-1 ${full ? "col-span-2" : ""}`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    {t.fields[key]}
                  </span>
                  <input
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className={`rounded-lg border border-zinc-700 bg-[#25282D] px-2.5 py-2 text-xs text-white focus:border-[#FF0012] focus:outline-none ${
                      key === "card" || key === "empId" ? "gk-mono" : ""
                    }`}
                  />
                </label>
              ))}
            </div>

            {banner && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-500/20 px-3 py-2.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/40">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {banner.text}
              </div>
            )}

            <button
              type="button"
              onClick={() => setBanner({ kind: "ok", text: t.savedEnroll })}
              className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#168A50] text-sm font-bold text-white transition hover:bg-[#137945]"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t.saveEnroll}
            </button>
          </>
        )}
      </div>

      {/* Footer notice */}
      <div className="border-t border-zinc-800 bg-[#141518] px-4 py-2 text-center text-[10px] text-zinc-500">
        {t.notice}
      </div>
    </div>
  );
}
export default AndroidPdaScreen;
