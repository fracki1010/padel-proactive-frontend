import { addToast, Button, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Spinner } from "@heroui/react";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { getErrorMessage } from "../../../services/apiError";
import type { TeamAvailabilityRange, TournamentTeam } from "../../../services/tournamentService";
import { useSaveTeamAvailability, useTeamAvailability } from "../hooks/useTournaments";

type AvailabilityModalProps = {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  categoryId: string;
  team: TournamentTeam;
};

type Slot = 1 | 2;
type RowsBySlot = Record<Slot, TeamAvailabilityRange[]>;

const emptyRange = (): TeamAvailabilityRange => ({ date: "", start: "", end: "" });

// Blocks are times a player can NOT play. Anything not entered counts as free.
const PlayerBlocks = ({
  label, rows, onChange, onSave, isSaving,
}: {
  label: string;
  rows: TeamAvailabilityRange[];
  onChange: (rows: TeamAvailabilityRange[]) => void;
  onSave: () => void;
  isSaving: boolean;
}) => {
  const update = (index: number, field: keyof TeamAvailabilityRange, value: string) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));

  return (
    <section className="space-y-3 rounded-lg bg-surface-container p-3">
      <p className="font-bold text-foreground">{label}</p>
      {rows.length === 0 && <p className="text-sm text-on-surface-variant">Sin horarios no disponibles: juega en cualquier horario.</p>}
      {rows.map((row, index) => (
        <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
          <Input aria-label="Fecha" type="date" value={row.date} onValueChange={(v) => update(index, "date", v)} variant="bordered" size="sm" />
          <Input aria-label="Desde" type="time" value={row.start} onValueChange={(v) => update(index, "start", v)} variant="bordered" size="sm" />
          <Input aria-label="Hasta" type="time" value={row.end} onValueChange={(v) => update(index, "end", v)} variant="bordered" size="sm" />
          <Button isIconOnly size="sm" variant="flat" color="danger" aria-label="Quitar horario" onPress={() => onChange(rows.filter((_, i) => i !== index))}>
            <Trash2 size={14} />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap justify-between gap-2">
        <Button size="sm" variant="flat" startContent={<Plus size={14} />} onPress={() => onChange([...rows, emptyRange()])} className="font-bold">
          Agregar horario
        </Button>
        <Button size="sm" color="primary" onPress={onSave} isLoading={isSaving} className="font-black">
          Guardar {label.toLowerCase()}
        </Button>
      </div>
    </section>
  );
};

export const AvailabilityModal = ({ isOpen, onClose, tournamentId, categoryId, team }: AvailabilityModalProps) => {
  const { data, isLoading, isError } = useTeamAvailability(tournamentId, categoryId, team._id, isOpen);
  const save = useSaveTeamAvailability(tournamentId, categoryId, team._id);
  // Local edits only; until the admin edits, the rows are what the server returned.
  const [edited, setEdited] = useState<Partial<RowsBySlot>>({});
  const rows: RowsBySlot = {
    1: edited[1] ?? data?.players[1] ?? [],
    2: edited[2] ?? data?.players[2] ?? [],
  };
  const setRows = (slot: Slot) => (next: TeamAvailabilityRange[]) => setEdited((prev) => ({ ...prev, [slot]: next }));

  const handleSave = async (slot: Slot) => {
    const cleaned = rows[slot];
    if (cleaned.some((row) => !row.date || !row.start || !row.end || row.start >= row.end)) {
      return addToast({ title: "Completá fecha y horas, y que 'Desde' sea anterior a 'Hasta'.", color: "warning" });
    }
    try {
      await save.mutateAsync({ player: slot, ranges: cleaned });
      addToast({ title: "Horarios guardados", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No pudimos guardar los horarios."), color: "danger" });
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="2xl" backdrop="blur" scrollBehavior="inside" className="bg-surface-container-high text-foreground dark">
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">
          <h2 className="text-xl font-black">Horarios de {team.name}</h2>
          <p className="text-sm font-normal text-on-surface-variant">
            Cargá los horarios en que cada jugador no puede jugar. Lo que no cargues cuenta como libre.
          </p>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {isLoading && <div className="flex justify-center py-6"><Spinner color="primary" /></div>}
          {isError && <p className="text-sm text-danger">No pudimos cargar los horarios de la pareja.</p>}
          {data && (
            <>
              <PlayerBlocks
                label={team.player1Name || "Jugador 1"}
                rows={rows[1]}
                onChange={setRows(1)}
                onSave={() => handleSave(1)}
                isSaving={save.isPending && save.variables?.player === 1}
              />
              <PlayerBlocks
                label={team.player2Name || "Jugador 2"}
                rows={rows[2]}
                onChange={setRows(2)}
                onSave={() => handleSave(2)}
                isSaving={save.isPending && save.variables?.player === 2}
              />
            </>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="light" onPress={onClose}>Cerrar</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
