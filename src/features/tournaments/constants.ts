import type { TournamentStatus } from "../../services/tournamentService";

export const MIN_CATEGORY_TEAMS = 2;
export const MAX_CATEGORY_TEAMS = 64;

export type TournamentStatusColor =
  | "default"
  | "primary"
  | "success"
  | "danger";

export const TOURNAMENT_STATUS_META: Record<
  TournamentStatus,
  { label: string; color: TournamentStatusColor }
> = {
  draft: { label: "Borrador", color: "default" },
  in_progress: { label: "En curso", color: "primary" },
  finished: { label: "Finalizado", color: "success" },
  cancelled: { label: "Cancelado", color: "danger" },
};

