import {
  addToast, Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader,
} from "@heroui/react";
import { useState } from "react";

import { useConfirm } from "../../../hooks/useConfirm";
import { getErrorMessage } from "../../../services/apiError";
import { resolveChampionId, type TournamentMatch, type TournamentTeam } from "../../../services/tournamentService";
import { useClearResult, useRecordResult, useUpdateResult } from "../hooks/useTournaments";
import { SetScoreInputs } from "./SetScoreInputs";
import { setRowsFromSets, toSetPayload, type SetRow } from "../utils/setRows";

type ResultModalProps = {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  categoryId: string;
  match: TournamentMatch;
  teams: TournamentTeam[];
};

const teamName = (teams: TournamentTeam[], id: string | null): string =>
  (id && teams.find((team) => team._id === id)?.name) || "Por definir";

export const ResultModal = ({ isOpen, onClose, tournamentId, categoryId, match, teams }: ResultModalProps) => {
  const confirm = useConfirm();
  const recordResult = useRecordResult(tournamentId, categoryId);
  const updateResult = useUpdateResult(tournamentId, categoryId);
  const clearResult = useClearResult(tournamentId, categoryId);
  const [rows, setRows] = useState<SetRow[]>(() => setRowsFromSets(match.sets));
  const [error, setError] = useState("");
  const isPlayed = match.status === "played";

  const handleSave = async () => {
    setError("");
    const payload = toSetPayload(rows);
    if ("error" in payload) return addToast({ title: payload.error, color: "warning" });
    const setsA = payload.sets.filter((set) => set.a > set.b).length;
    const setsB = payload.sets.length - setsA;
    const confirmed = await confirm(`¿Guardar el resultado ${setsA} - ${setsB} en sets para este partido?`,
      { title: "Registrar resultado", confirmText: "Guardar" });
    if (!confirmed) return;
    try {
      const mutation = isPlayed ? updateResult : recordResult;
      const result = await mutation.mutateAsync({ matchId: match._id, sets: payload.sets });
      addToast({ title: isPlayed ? "Resultado actualizado" : "Resultado registrado", color: "success" });
      const championId = resolveChampionId(result.champion);
      if (championId) addToast({ title: `¡Campeón definido: ${teamName(teams, championId)}!`, color: "success" });
      onClose();
    } catch (saveError) {
      setError(getErrorMessage(saveError, "No se pudo registrar el resultado."));
    }
  };

  const handleClear = async () => {
    setError("");
    const confirmed = await confirm("¿Borrar el resultado? Se deshacen los avances posteriores de la llave.",
      { title: "Borrar resultado", variant: "danger", confirmText: "Borrar" });
    if (!confirmed) return;
    try {
      await clearResult.mutateAsync(match._id);
      addToast({ title: "Resultado borrado", color: "success" });
      onClose();
    } catch (clearError) {
      setError(getErrorMessage(clearError, "No se pudo borrar el resultado."));
    }
  };

  const labelClass = "text-xs font-bold uppercase tracking-wider text-on-surface-variant truncate";
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" backdrop="blur" className="bg-surface-container-high text-foreground dark">
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">
          <h2 className="text-xl font-black">{isPlayed ? "Editar resultado" : "Registrar resultado"}</h2>
          <p className="text-sm font-normal text-on-surface-variant">Cargá los juegos de cada set. El tercero es súper tie-break a 10 si hace falta.</p>
        </ModalHeader>
        <ModalBody className="space-y-4">
          <div className="grid grid-cols-[6rem_1fr_1fr] gap-2">
            <span />
            <p className={labelClass}>{teamName(teams, match.teamA)}</p>
            <p className={labelClass}>{teamName(teams, match.teamB)}</p>
          </div>
          <SetScoreInputs rows={rows} onChange={setRows} labelA={teamName(teams, match.teamA)} labelB={teamName(teams, match.teamB)} size="lg" />
          {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        </ModalBody>
        <ModalFooter className="flex-wrap gap-2">
          <Button variant="light" onPress={onClose} isDisabled={recordResult.isPending || updateResult.isPending || clearResult.isPending}>Cancelar</Button>
          {isPlayed && (
            <Button color="danger" variant="flat" onPress={handleClear} isLoading={clearResult.isPending} className="font-bold">
              Borrar resultado
            </Button>
          )}
          <Button color="primary" onPress={handleSave} isLoading={recordResult.isPending || updateResult.isPending} className="font-black">
            Guardar resultado
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
