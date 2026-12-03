import { addToast, Button, Chip, Spinner } from "@heroui/react";
import { ArrowRight, CalendarRange, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useConfirm } from "../../../hooks/useConfirm";
import { getErrorMessage } from "../../../services/apiError";
import type { Tournament } from "../../../services/tournamentService";
import { TournamentFormModal } from "../components/TournamentFormModal";
import { TOURNAMENT_STATUS_META } from "../constants";
import { useDeleteTournament, useTournaments } from "../hooks/useTournaments";

const courtCountLabel = (count: number): string =>
  `${count} ${count === 1 ? "cancha" : "canchas"}`;

export const Tournaments = () => {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useTournaments();
  const deleteTournament = useDeleteTournament();
  const confirm = useConfirm();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Tournament | null>(null);

  const tournaments = data ?? [];

  const openCreate = () => {
    setEditing(null);
    setIsModalOpen(true);
  };

  const openEdit = (tournament: Tournament) => {
    setEditing(tournament);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditing(null);
  };

  const handleDelete = async (tournament: Tournament) => {
    const confirmed = await confirm(
      "¿Eliminar este torneo? Se borrarán sus categorías, parejas y partidos. Las reservas no se modifican.",
      { title: "Eliminar torneo", variant: "danger", confirmText: "Eliminar" },
    );
    if (!confirmed) return;

    try {
      await deleteTournament.mutateAsync(tournament._id);
      addToast({ title: "Torneo eliminado", color: "success" });
    } catch (error) {
      addToast({
        title: getErrorMessage(error, "No se pudo eliminar el torneo"),
        color: "danger",
      });
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 w-full">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">Admin · Torneos</span>
          <h1 className="text-3xl font-black text-foreground tracking-tight leading-tight">
            Torneos
          </h1>
          <p className="text-sm text-on-surface-variant">
            Organizá torneos y bloqueá las canchas mientras están en curso.
          </p>
        </div>
        <Button
          color="primary"
          className="w-full rounded-xl font-bold shadow-sm sm:w-auto min-h-[48px]"
          startContent={<Plus size={18} />}
          onPress={openCreate}
        >
          Nuevo torneo
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner color="primary" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center min-h-[280px] text-center p-8 bg-dark-200 rounded-md border border-black/5 dark:border-white/5">
          <h3 className="text-lg font-bold mb-1 text-foreground">
            No pudimos cargar los torneos
          </h3>
          <p className="text-on-surface-variant text-sm">
            Reintentá en unos segundos.
          </p>
        </div>
      ) : tournaments.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[280px] text-center p-8 bg-dark-200 rounded-md border border-black/5 dark:border-white/5">
          <Trophy size={48} className="text-on-surface-variant mb-4" />
          <h3 className="text-xl font-bold mb-1 text-foreground">
            Todavía no hay torneos
          </h3>
          <p className="text-on-surface-variant text-sm mb-5">
            Creá el primero para empezar a organizar categorías y parejas.
          </p>
          <Button
            color="primary"
            className="rounded-md font-black shadow-lg shadow-primary/20"
            startContent={<Plus size={18} />}
            onPress={openCreate}
          >
            Nuevo torneo
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {tournaments.map((tournament) => {
            const status = TOURNAMENT_STATUS_META[tournament.status];
            return (
              <article
                key={tournament._id}
                className="space-y-3 rounded-2xl bg-surface-container-low p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-black text-foreground truncate">
                      {tournament.name}
                    </h2>
                    {tournament.description?.trim() && (
                      <p className="text-sm text-on-surface-variant line-clamp-2">
                        {tournament.description}
                      </p>
                    )}
                  </div>
                  <Chip
                    size="sm"
                    variant="flat"
                    color={status.color}
                    className="font-bold shrink-0"
                  >
                    {status.label}
                  </Chip>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarRange size={15} />
                    {tournament.startDate} → {tournament.endDate}
                  </span>
                  <span>{courtCountLabel(tournament.courts?.length ?? 0)}</span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-black/5 pt-3 dark:border-white/5">
                  <Button
                    size="sm"
                    variant="light"
                    color="primary"
                    endContent={<ArrowRight size={16} />}
                    onPress={() => navigate(`/torneos/${tournament._id}`)}
                    className="font-bold"
                  >
                    Abrir
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      isIconOnly
                      size="sm"
                      variant="light"
                      aria-label={`Editar ${tournament.name}`}
                      onPress={() => openEdit(tournament)}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      isIconOnly
                      size="sm"
                      variant="light"
                      color="danger"
                      aria-label={`Eliminar ${tournament.name}`}
                      onPress={() => handleDelete(tournament)}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <TournamentFormModal
        key={`${isModalOpen ? "open" : "closed"}-${editing?._id ?? "new"}`}
        isOpen={isModalOpen}
        onClose={closeModal}
        editing={editing}
      />
    </div>
  );
};
