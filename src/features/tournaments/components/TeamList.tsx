import {
  addToast, Button, Chip, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader,
  Spinner,
} from "@heroui/react";
import { CalendarClock, Pencil, Plus, Trash2, UserMinus } from "lucide-react";
import { useState } from "react";

import { fieldInputClassNames } from "../../../components/ui/fieldStyles";
import { useConfirm } from "../../../hooks/useConfirm";
import { getErrorMessage } from "../../../services/apiError";
import type { TeamPayload, TournamentTeam } from "../../../services/tournamentService";
import type { User } from "../../../types";
import { ClientPickerDrawer } from "../../fixed-bookings/components/ClientPickerDrawer";
import { useCreateTeam, useDeleteTeam, useTeams, useUpdateTeam, useWithdrawTeam } from "../hooks/useTournaments";
import { AvailabilityModal } from "./AvailabilityModal";

type TeamListProps = {
  tournamentId: string; categoryId: string; categoryName: string; maxTeams?: number | null;
  startDate?: string; endDate?: string;
};
type TeamFormModalProps = { isOpen: boolean; onClose: () => void; tournamentId: string; categoryId: string; editing: TournamentTeam | null };
type PlayerFieldsProps = {
  idPrefix: string; label: string; name: string; phone: string; linked: boolean;
  onNameChange: (value: string) => void; onPhoneChange: (value: string) => void;
  onPickClient: () => void; onUnlink: () => void;
};
type PlayerSlot = 1 | 2;

const labelClass = "text-sm font-semibold text-on-surface-variant uppercase tracking-wider";

// Traffic light for the schedule proposal: who has saved their free times.
const AVAILABILITY_META = {
  complete: { label: "Horarios completos", color: "success" },
  partial: { label: "Falta un jugador", color: "warning" },
  none: { label: "Sin horarios cargados", color: "danger" },
} as const;

// A linked player's name and phone come from the client, so they are read-only
// (spec R1). Unlinking clears the phone too, so the phone rule does not relink.
const PlayerFields = ({ idPrefix, label, name, phone, linked, onNameChange, onPhoneChange, onPickClient, onUnlink }: PlayerFieldsProps) => (
  <div className="space-y-3 rounded-md border border-black/5 dark:border-white/5 bg-black/5 dark:bg-white/5 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{label}</p>
      <div className="flex items-center gap-2">
        {linked ? (
          <>
            <Chip size="sm" variant="flat" color="success" className="font-bold">Cliente vinculado</Chip>
            <Button size="sm" variant="flat" onPress={onUnlink} className="font-bold">Desvincular</Button>
          </>
        ) : (
          <Button size="sm" variant="flat" onPress={onPickClient} className="font-bold">Buscar cliente</Button>
        )}
      </div>
    </div>
    <div className="space-y-2"><label htmlFor={`${idPrefix}-name`} className={labelClass}>Nombre</label>
      <Input id={`${idPrefix}-name`} value={name} onValueChange={onNameChange} isReadOnly={linked} placeholder="Nombre y apellido" variant="bordered" size="lg" classNames={fieldInputClassNames.lg} /></div>
    <div className="space-y-2"><label htmlFor={`${idPrefix}-phone`} className={labelClass}>Teléfono</label>
      <Input id={`${idPrefix}-phone`} value={phone} onValueChange={onPhoneChange} isReadOnly={linked} placeholder="Opcional" variant="bordered" size="lg" classNames={fieldInputClassNames.lg} /></div>
  </div>
);

const TeamFormModal = ({ isOpen, onClose, tournamentId, categoryId, editing }: TeamFormModalProps) => {
  const createTeam = useCreateTeam(tournamentId, categoryId);
  const updateTeam = useUpdateTeam(tournamentId, categoryId);
  // Parent remounts the modal on open/edit changes, so props seed the state.
  const [player1Name, setPlayer1Name] = useState(editing?.player1Name ?? "");
  const [player1Phone, setPlayer1Phone] = useState(editing?.player1Phone ?? "");
  const [player1UserId, setPlayer1UserId] = useState(editing?.player1UserId ?? "");
  const [player2Name, setPlayer2Name] = useState(editing?.player2Name ?? "");
  const [player2Phone, setPlayer2Phone] = useState(editing?.player2Phone ?? "");
  const [player2UserId, setPlayer2UserId] = useState(editing?.player2UserId ?? "");
  const [seed, setSeed] = useState(editing?.seed != null ? String(editing.seed) : "");
  const [pickerSlot, setPickerSlot] = useState<PlayerSlot | null>(null);
  const isSaving = createTeam.isPending || updateTeam.isPending;

  const linkPlayer = (slot: PlayerSlot, user: User) => {
    if (slot === 1) {
      setPlayer1UserId(user._id);
      setPlayer1Name(user.name);
      setPlayer1Phone(user.phoneNumber ?? "");
    } else {
      setPlayer2UserId(user._id);
      setPlayer2Name(user.name);
      setPlayer2Phone(user.phoneNumber ?? "");
    }
  };

  const unlinkPlayer = (slot: PlayerSlot) => {
    if (slot === 1) {
      setPlayer1UserId("");
      setPlayer1Phone("");
    } else {
      setPlayer2UserId("");
      setPlayer2Phone("");
    }
  };

  const handleSubmit = async () => {
    if (!player1Name.trim() || !player2Name.trim()) {
      return addToast({ title: "Completá el nombre de ambos jugadores.", color: "warning" });
    }
    let parsedSeed: number | null = null;
    if (seed.trim()) {
      const value = Number(seed);
      if (!Number.isInteger(value) || value < 1) {
        return addToast({ title: "La semilla debe ser un entero positivo.", color: "warning" });
      }
      parsedSeed = value;
    }
    // The server derives the team name from the resolved players.
    const payload: TeamPayload = {
      player1Name: player1Name.trim(), player2Name: player2Name.trim(),
      player1Phone: player1Phone.trim(), player2Phone: player2Phone.trim(),
      player1UserId: player1UserId || null, player2UserId: player2UserId || null,
      seed: parsedSeed,
    };
    try {
      if (editing) {
        await updateTeam.mutateAsync({ teamId: editing._id, data: payload });
        addToast({ title: "Pareja actualizada", color: "success" });
      } else {
        await createTeam.mutateAsync(payload);
        addToast({ title: "Pareja registrada", color: "success" });
      }
      onClose();
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No se pudo guardar la pareja"), color: "danger" });
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} size="2xl" backdrop="blur" className="bg-surface-container-high text-foreground dark">
        <ModalContent>
          <ModalHeader className="flex flex-col gap-1">
            <h2 className="text-xl font-black">{editing ? "Editar pareja" : "Nueva pareja"}</h2>
            <p className="text-sm font-normal text-on-surface-variant">Cargá los dos jugadores. El cliente y el teléfono son opcionales.</p>
          </ModalHeader>
          <ModalBody className="space-y-4">
            <PlayerFields
              idPrefix="player1" label="Jugador 1" name={player1Name} phone={player1Phone} linked={Boolean(player1UserId)}
              onNameChange={setPlayer1Name} onPhoneChange={setPlayer1Phone}
              onPickClient={() => setPickerSlot(1)} onUnlink={() => unlinkPlayer(1)}
            />
            <PlayerFields
              idPrefix="player2" label="Jugador 2" name={player2Name} phone={player2Phone} linked={Boolean(player2UserId)}
              onNameChange={setPlayer2Name} onPhoneChange={setPlayer2Phone}
              onPickClient={() => setPickerSlot(2)} onUnlink={() => unlinkPlayer(2)}
            />
            <div className="space-y-2"><label htmlFor="team-seed" className={labelClass}>Semilla</label>
              <Input id="team-seed" type="number" min={1} value={seed} onValueChange={setSeed} placeholder="Opcional" variant="bordered" size="lg" classNames={fieldInputClassNames.lg} /></div>
          </ModalBody>
          <ModalFooter>
            <Button variant="light" onPress={onClose} isDisabled={isSaving}>Cancelar</Button>
            <Button color="primary" onPress={handleSubmit} isLoading={isSaving} className="font-black">
              {editing ? "Guardar cambios" : "Registrar pareja"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      <ClientPickerDrawer
        isOpen={pickerSlot !== null}
        onClose={() => setPickerSlot(null)}
        onSelectClient={(user) => { if (pickerSlot !== null) linkPlayer(pickerSlot, user); }}
      />
    </>
  );
};

export const TeamList = ({ tournamentId, categoryId, categoryName, maxTeams, startDate, endDate }: TeamListProps) => {
  const { data, isLoading, isError } = useTeams(tournamentId, categoryId);
  const withdrawTeam = useWithdrawTeam(tournamentId, categoryId);
  const deleteTeam = useDeleteTeam(tournamentId, categoryId);
  const confirm = useConfirm();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<TournamentTeam | null>(null);
  const [availabilityTeam, setAvailabilityTeam] = useState<TournamentTeam | null>(null);
  const teams = data ?? [];
  const registeredCount = teams.filter((team) => team.status !== "withdrawn").length;
  const closeModal = () => { setIsModalOpen(false); setEditing(null); };
  const openCreate = () => { setEditing(null); setIsModalOpen(true); };
  const openEdit = (team: TournamentTeam) => { setEditing(team); setIsModalOpen(true); };

  const handleWithdraw = async (team: TournamentTeam) => {
    const confirmed = await confirm(`¿Retirar a "${team.name}" de ${categoryName}? Libera su cupo y no participará de la llave.`, { title: "Retirar pareja", variant: "danger", confirmText: "Retirar" });
    if (!confirmed) return;
    try {
      await withdrawTeam.mutateAsync(team._id);
      addToast({ title: "Pareja retirada", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No se pudo retirar la pareja"), color: "danger" });
    }
  };

  const handleDelete = async (team: TournamentTeam) => {
    const confirmed = await confirm(`¿Eliminar a "${team.name}" de ${categoryName}?`, { title: "Eliminar pareja", variant: "danger", confirmText: "Eliminar" });
    if (!confirmed) return;
    try {
      await deleteTeam.mutateAsync(team._id);
      addToast({ title: "Pareja eliminada", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No se pudo eliminar la pareja"), color: "danger" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-on-surface-variant">
          {registeredCount}{maxTeams != null ? ` / ${maxTeams}` : ""} parejas registradas en {categoryName}.
        </p>
        <Button color="primary" size="sm" startContent={<Plus size={16} />} onPress={openCreate} className="rounded-md font-black">
          Nueva pareja
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner color="primary" /></div>
      ) : isError ? (
        <div className="rounded-md border border-black/5 dark:border-white/5 bg-dark-200 p-6 text-center">
          <p className="font-bold text-foreground">No pudimos cargar las parejas</p>
          <p className="text-sm text-on-surface-variant">Reintentá en unos segundos.</p>
        </div>
      ) : teams.length === 0 ? (
        <div className="rounded-md border border-dashed border-black/10 dark:border-white/10 bg-dark-200 p-8 text-center">
          <p className="font-bold text-foreground">Todavía no hay parejas</p>
          <p className="text-sm text-on-surface-variant">Registrá la primera pareja de esta categoría.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {teams.map((team) => (
            <article key={team._id} className="rounded-lg border border-black/5 dark:border-white/5 bg-dark-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-black text-foreground truncate">{team.name}</h3>
                  <p className="text-sm text-on-surface-variant truncate">{team.player1Name} / {team.player2Name}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {team.seed != null && <Chip size="sm" variant="flat" color="primary" className="font-bold">Semilla {team.seed}</Chip>}
                  {team.status === "withdrawn" && <Chip size="sm" variant="flat" color="danger" className="font-bold">Retirada</Chip>}
                  {team.status !== "withdrawn" && team.availability && (
                    <Chip size="sm" variant="flat" color={AVAILABILITY_META[team.availability].color} className="font-bold">
                      {AVAILABILITY_META[team.availability].label}
                    </Chip>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="flat" startContent={<CalendarClock size={14} />} onPress={() => setAvailabilityTeam(team)} className="font-bold">Horarios</Button>
                <Button size="sm" variant="flat" startContent={<Pencil size={14} />} onPress={() => openEdit(team)} className="font-bold">Editar</Button>
                {team.status !== "withdrawn" && (
                  <Button size="sm" variant="flat" color="warning" startContent={<UserMinus size={14} />} onPress={() => handleWithdraw(team)} className="font-bold">Retirar</Button>
                )}
                <Button size="sm" variant="flat" color="danger" startContent={<Trash2 size={14} />} onPress={() => handleDelete(team)} className="font-bold">Eliminar</Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <TeamFormModal
        key={`${isModalOpen ? "open" : "closed"}-${editing?._id ?? "new"}`}
        isOpen={isModalOpen} onClose={closeModal} tournamentId={tournamentId}
        categoryId={categoryId} editing={editing}
      />
      {availabilityTeam && startDate && endDate && (
        <AvailabilityModal
          key={availabilityTeam._id}
          isOpen onClose={() => setAvailabilityTeam(null)} tournamentId={tournamentId}
          categoryId={categoryId} team={availabilityTeam} startDate={startDate} endDate={endDate}
        />
      )}
    </div>
  );
};
