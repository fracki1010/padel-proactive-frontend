import { addToast, Button, Input } from "@heroui/react";
import { useState } from "react";

import { getErrorMessage } from "../../../services/apiError";
import type { PointsScale, SeedProposalRow, Tournament } from "../../../services/tournamentService";
import { tournamentService } from "../../../services/tournamentService";
import { useInvalidateTeams, useUpdateTournament } from "../hooks/useTournaments";

type CircuitPanelProps = {
  tournamentId: string;
  tournament: Tournament;
  categoryId: string;
};

// Defaults match the server (tournamentCircuit.js).
const DEFAULT_SCALE: PointsScale = {
  zoneWin: 3, earlyExit: 10, quarterfinal: 20, semifinal: 40, finalist: 60, champion: 100,
};

const SCALE_LABELS: { key: keyof PointsScale; label: string }[] = [
  { key: "zoneWin", label: "Victoria en zona" },
  { key: "earlyExit", label: "Eliminado en llave temprana" },
  { key: "quarterfinal", label: "Cuartos" },
  { key: "semifinal", label: "Semifinal" },
  { key: "finalist", label: "Finalista" },
  { key: "champion", label: "Campeón" },
];

export const CircuitPanel = ({ tournamentId, tournament, categoryId }: CircuitPanelProps) => {
  const updateTournament = useUpdateTournament();
  const invalidateTeams = useInvalidateTeams(tournamentId, categoryId);
  const [scale, setScale] = useState<PointsScale>(tournament.pointsScale ?? DEFAULT_SCALE);
  const [proposal, setProposal] = useState<SeedProposalRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);

  const saveScale = () => {
    const values = SCALE_LABELS.map(({ key }) => scale[key]);
    if (values.some((value) => !Number.isInteger(value) || value < 0)) {
      addToast({ title: "Los puntos deben ser enteros de 0 o más.", color: "warning" });
      return;
    }
    updateTournament.mutate(
      { id: tournamentId, data: { pointsScale: scale } },
      {
        onSuccess: () => addToast({ title: "Puntos del circuito guardados", color: "success" }),
        onError: (error) => addToast({ title: getErrorMessage(error, "No pudimos guardar los puntos."), color: "danger" }),
      },
    );
  };

  const propose = async () => {
    setLoading(true);
    try {
      const data = await tournamentService.seedProposal(tournamentId, categoryId);
      setProposal(data.rows);
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No pudimos proponer las semillas."), color: "danger" });
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!proposal) return;
    setApplying(true);
    try {
      await tournamentService.applySeeds(tournamentId, categoryId,
        proposal.map((row) => ({ teamId: row.teamId, seed: row.proposedSeed })));
      invalidateTeams();
      addToast({ title: "Semillas aplicadas", color: "success" });
      setProposal(null);
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No pudimos aplicar las semillas."), color: "danger" });
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl bg-default-100 p-3">
      <p className="text-sm font-bold">Puntos del circuito y semillas</p>
      <p className="text-xs text-on-surface-variant">
        Los puntos suman por torneo. La propuesta de semillas sale del ranking del club; vos la revisás antes de aplicarla.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        {SCALE_LABELS.map(({ key, label }) => (
          <Input
            key={key}
            label={label}
            type="number"
            min={0}
            value={String(scale[key])}
            onValueChange={(value) => setScale({ ...scale, [key]: Number(value) })}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button color="primary" variant="flat" onPress={saveScale} isLoading={updateTournament.isPending}>
          Guardar puntos
        </Button>
        <Button variant="flat" onPress={propose} isLoading={loading}>Proponer semillas</Button>
      </div>
      {proposal && (
        <div className="space-y-2">
          <ol className="space-y-1 text-sm">
            {proposal.map((row) => (
              <li key={row.teamId}>
                #{row.proposedSeed} {row.name} · {row.points} pts
                {row.currentSeed != null ? ` · semilla actual ${row.currentSeed}` : ""}
              </li>
            ))}
          </ol>
          <Button color="primary" onPress={apply} isLoading={applying}>Aplicar semillas</Button>
        </div>
      )}
    </div>
  );
};
