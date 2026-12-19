import { addToast, Button, Input } from "@heroui/react";
import { useEffect, useState } from "react";

import { getErrorMessage } from "../../../services/apiError";
import type { FormatOption, FormatPlan } from "../../../services/tournamentService";
import { tournamentService } from "../../../services/tournamentService";

type FormatPlanPanelProps = {
  tournamentId: string;
  categoryId: string;
};

const range = (min: number | null, max: number) => (min === null ? `—` : min === max ? `${min}` : `${min}–${max}`);

const OptionRow = ({ option, recommended }: { option: FormatOption; recommended: boolean }) => (
  <div className={`space-y-1 rounded-lg p-2 text-sm ${recommended ? "bg-primary/10" : "bg-default-50"}`}>
    <p className="font-semibold">
      {option.label}
      {recommended ? " · recomendado" : ""}
      {!option.fitsDays ? " · no entra en los días del torneo" : ""}
    </p>
    <p className="text-xs text-on-surface-variant">
      {option.totalMatches} partidos · días {range(option.minDays, option.maxDays)} · partidos de zona por pareja{" "}
      {option.matchesPerPairMin === option.matchesPerPairMax
        ? option.matchesPerPairMin
        : `${option.matchesPerPairMin}–${option.matchesPerPairMax}`}
      {option.zoneSizes.length > 0 ? ` · zonas ${option.zoneSizes.join("-")}` : ""}
      {option.zoneSpread !== null ? ` · diferencia de ranking entre zonas ${option.zoneSpread}` : ""}
    </p>
    <ul className="list-disc pl-5 text-xs">
      {option.explanation.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
    <ol className="list-decimal pl-5 text-xs">
      {option.phases.map((phase) => (
        <li key={phase.name}>
          {phase.name}: {phase.matches} partidos, {range(phase.minDays, phase.maxDays)} día(s)
        </li>
      ))}
    </ol>
  </div>
);

export const FormatPlanPanel = ({ tournamentId, categoryId }: FormatPlanPanelProps) => {
  const [dayMinutes, setDayMinutes] = useState("600");
  const [plan, setPlan] = useState<FormatPlan | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async (minutes: number) => {
    setLoading(true);
    try {
      setPlan(await tournamentService.formatPlan(tournamentId, categoryId, minutes));
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No pudimos calcular los formatos."), color: "danger" });
    } finally {
      setLoading(false);
    }
  };

  // The recommendation is computed as soon as the drawer opens; no extra click needed.
  useEffect(() => {
    void load(Number(dayMinutes));
    // Runs once on mount; "Recalcular" handles later changes to the minutes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tournamentId, categoryId]);

  const recommended = plan?.recommended ?? null;
  const others = plan?.options.filter((option) => option.id !== recommended?.id) ?? [];

  return (
    <div className="space-y-3 rounded-xl bg-default-100 p-3">
      <p className="text-sm font-bold">Formato del torneo según sus días</p>
      <p className="text-xs text-on-surface-variant">
        Cada formato muestra cómo se juega y cuántos días necesita. Solo se recomienda uno que termina exactamente en los días del torneo. No crea partidos ni zonas.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <Input
          label="Minutos jugables por día y cancha"
          type="number"
          min={60}
          value={dayMinutes}
          onValueChange={setDayMinutes}
          className="max-w-xs"
        />
        <Button variant="flat" onPress={() => load(Number(dayMinutes))} isLoading={loading}>Recalcular</Button>
      </div>
      {plan && (
        <div className="space-y-2">
          <p className="text-xs text-on-surface-variant">
            {plan.teams} parejas · {plan.days} día(s) · {plan.slotsPerDay} partidos por día con las canchas del torneo
          </p>
          {plan.reason && <p className="text-sm text-warning">{plan.reason}</p>}
          {recommended && (
            <div className="space-y-1">
              <p className="text-xs font-semibold text-primary">Recomendado</p>
              <OptionRow option={recommended} recommended />
            </div>
          )}
          {others.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-on-surface-variant">Otras opciones</p>
              {others.map((option) => (
                <OptionRow key={option.id} option={option} recommended={false} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
