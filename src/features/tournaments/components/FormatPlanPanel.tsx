import { addToast, Button, Input } from "@heroui/react";
import { useState } from "react";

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
      {!option.fitsDays ? " · no entra en los días" : ""}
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

  const load = async () => {
    setLoading(true);
    try {
      setPlan(await tournamentService.formatPlan(tournamentId, categoryId, Number(dayMinutes)));
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No pudimos calcular los formatos."), color: "danger" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl bg-default-100 p-3">
      <p className="text-sm font-bold">Formato recomendado para los días del torneo</p>
      <p className="text-xs text-on-surface-variant">
        Solo muestra opciones que terminan exactamente en los días del torneo. No crea partidos ni zonas.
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
        <Button variant="flat" onPress={load} isLoading={loading}>Calcular opciones</Button>
      </div>
      {plan && (
        <div className="space-y-2">
          <p className="text-xs text-on-surface-variant">
            {plan.teams} parejas · {plan.days} día(s) · {plan.slotsPerDay} partidos por día con las canchas del torneo
          </p>
          {plan.reason && <p className="text-sm text-warning">{plan.reason}</p>}
          {plan.options.map((option) => (
            <OptionRow key={option.id} option={option} recommended={plan.recommended?.id === option.id} />
          ))}
        </div>
      )}
    </div>
  );
};
