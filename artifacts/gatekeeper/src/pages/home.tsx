import { useEffect, useState } from "react";
import { ArrowUpRight, Monitor, Tv, Smartphone, Cpu, Server } from "lucide-react";

type Locale = "en" | "fr";
const KEY = "gk.launcher.locale";
const base = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + "/";

const t = {
  en: {
    tag: "Imported starter v1.1",
    title: "Construction-site access and presence, for site operators.",
    intro:
      "This project was imported from the BuildUp! GateKeeper UI Starter archive. The two visual prototypes below are sample previews with mock data only. Nothing here reads live data or writes anything.",
    open: "Open prototype",
    web: ["Web Control Center", "Navigation, mock counts, worker listing and a simulated enrollment preview. Enrollment is not saved."],
    tv: ["TV Wall", "Read-only widescreen kiosk layout with headline metrics, activity and occupancy trend. Placeholders only; best viewed at 1920x1080."],
    statusTitle: "Current status",
    status: [
      ["Backend and database", "Not configured. The original server, database and business rules are preserved in the import, not running."],
      ["Google sign-in", "Not configured. No authentication is active in this preview."],
      ["Android PDA", "Kotlin Compose source included. Opens in Android Studio; no RFID scanner connected."],
      ["Raspberry Pi gateway", "Source included. No hardware connected; no BLE or MQTT data flowing."],
    ],
    note: "Sample figures, including the 100% access KPI, are illustrative only.",
    source: "Original files preserved in imports/BuildUp_GateKeeper_v1.1_UI_Starter/",
  },
  fr: {
    tag: "Projet de départ importé v1.1",
    title: "Accès et présence sur chantier, pour les opérateurs de site.",
    intro:
      "Ce projet a été importé depuis l'archive BuildUp! GateKeeper UI Starter. Les deux prototypes visuels ci-dessous sont des aperçus avec données fictives seulement. Rien ici ne lit de données réelles ni n'enregistre quoi que ce soit.",
    open: "Ouvrir le prototype",
    web: ["Centre de contrôle Web", "Navigation, comptes fictifs, liste des travailleurs et aperçu simulé de l'inscription. L'inscription n'est pas enregistrée."],
    tv: ["Mur TV", "Affichage kiosque grand écran en lecture seule : indicateurs principaux, activité et tendance d'occupation. Données fictives; idéal en 1920x1080."],
    statusTitle: "État actuel",
    status: [
      ["Serveur et base de données", "Non configurés. Le serveur, la base de données et les règles d'affaires d'origine sont conservés dans l'import, sans être exécutés."],
      ["Connexion Google", "Non configurée. Aucune authentification n'est active dans cet aperçu."],
      ["PDA Android", "Source Kotlin Compose incluse. S'ouvre dans Android Studio; aucun lecteur RFID branché."],
      ["Passerelle Raspberry Pi", "Source incluse. Aucun matériel branché; aucune donnée BLE ou MQTT."],
    ],
    note: "Les chiffres d'exemple, dont l'indicateur d'accès à 100 %, sont illustratifs seulement.",
    source: "Fichiers d'origine conservés dans imports/BuildUp_GateKeeper_v1.1_UI_Starter/",
  },
};

const statusIcons = [Server, Server, Smartphone, Cpu];

export default function Home() {
  const [locale, setLocale] = useState<Locale>(() => {
    try { return localStorage.getItem(KEY) === "fr" ? "fr" : "en"; } catch { return "en"; }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, locale); } catch { /* ignore */ }
    document.documentElement.lang = locale === "fr" ? "fr-CA" : "en";
  }, [locale]);
  const c = t[locale];
  const protos = [
    { id: "web", icon: Monitor, href: `${base}ui-preview/index.html`, path: "/ui-preview/index.html", text: c.web },
    { id: "tv", icon: Tv, href: `${base}tv/index.html`, path: "/tv/index.html", text: c.tv },
  ];

  return (
    <div className="min-h-[100dvh] bg-background">
      <div className="h-1.5 bg-primary" />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <img src={`${base}buildup-logo.png`} alt="BuildUp!" className="h-9 w-auto" data-testid="img-logo" />
          <span className="border-l border-border pl-3 text-sm font-bold uppercase tracking-[0.18em]">GateKeeper</span>
        </div>
        <div className="flex rounded-md border border-border p-0.5 font-mono text-xs" role="group" aria-label="Language">
          {(["fr", "en"] as Locale[]).map((l) => (
            <button
              key={l}
              onClick={() => setLocale(l)}
              aria-pressed={locale === l}
              data-testid={`button-locale-${l}`}
              className={`rounded px-3 py-1.5 uppercase transition-colors ${locale === l ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-16">
        <section className="pt-8 pb-12">
          <span className="inline-block rounded-sm bg-secondary px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-secondary-foreground" data-testid="text-tag">
            {c.tag}
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl" data-testid="text-title">
            {c.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">{c.intro}</p>
        </section>

        <section className="grid gap-4 md:grid-cols-2">
          {protos.map(({ id, icon: Icon, href, path, text }) => (
            <a
              key={id}
              href={href}
              data-testid={`link-prototype-${id}`}
              className="group flex flex-col rounded-lg border border-card-border bg-card p-6 transition-colors hover:border-primary"
            >
              <div className="flex items-start justify-between">
                <Icon className="h-6 w-6 text-primary" strokeWidth={1.75} />
                <ArrowUpRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
              </div>
              <h2 className="mt-6 text-xl font-bold">{text[0]}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{text[1]}</p>
              <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                <span className="text-sm font-semibold">{c.open}</span>
                <code className="font-mono text-xs text-muted-foreground">{path}</code>
              </div>
            </a>
          ))}
        </section>

        <section className="mt-12">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">{c.statusTitle}</h2>
          <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
            {c.status.map(([k, v], i) => {
              const Icon = statusIcons[i];
              return (
                <li key={i} className="flex gap-4 p-4" data-testid={`status-item-${i}`}>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="grid gap-1 md:grid-cols-[220px_1fr] md:gap-6 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <span className="h-2 w-2 rounded-full bg-muted-foreground/40" aria-hidden />
                      {k}
                    </span>
                    <span className="text-sm text-muted-foreground">{v}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">{c.note}</p>
        </section>

        <footer className="mt-14 border-t border-border pt-5 font-mono text-[11px] text-muted-foreground">{c.source}</footer>
      </main>
    </div>
  );
}
