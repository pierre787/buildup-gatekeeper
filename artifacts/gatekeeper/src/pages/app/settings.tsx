import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Timer, BatteryWarning } from 'lucide-react';
import { useUpdateSiteSettings, getListSitesQueryKey, type Site } from '@workspace/api-client-react';
import { Panel, Field, inputCls, Btn, Notice } from '@/components/gk';
import { errInfo, type FieldErrors } from '@/lib/gk';
import { useToast } from '@/hooks/use-toast';
import { type Ctx } from './shell';
import { NoSite } from './common';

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
  );
}
