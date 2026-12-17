import { api } from "./httpClient";

export type TournamentStatus = "draft" | "in_progress" | "finished" | "cancelled";
export type MatchStatus = "pending" | "ready" | "played" | "bye";

export interface Tournament {
  _id: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  status: TournamentStatus;
  courts: string[];
  zoneCount?: number | null;
  zoneFormat?: TournamentZoneFormat;
  matchDurationMinutes?: number;
  venue?: string;
  pointsScale?: PointsScale;
  activatedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type TournamentZoneFormat = "round_robin" | "rounds";

export interface PointsScale {
  zoneWin: number; earlyExit: number; quarterfinal: number; semifinal: number; finalist: number; champion: number;
}

export interface SeedProposalRow {
  teamId: string;
  name: string;
  points: number;
  currentSeed: number | null;
  proposedSeed: number;
}

export interface FormatPhase {
  name: string;
  matches: number;
  minDays: number | null;
  maxDays: number;
}

export interface FormatOption {
  id: string;
  label: string;
  format: "direct" | "round_robin" | "rounds";
  teams: number;
  zoneCount: number;
  zoneSizes: number[];
  phases: FormatPhase[];
  matchesPerPairMin: number;
  matchesPerPairMax: number;
  zoneSpread: number | null;
  minDays: number | null;
  maxDays: number;
  totalMatches: number;
  fitsDays: boolean;
  explanation: string[];
}

export interface FormatPlan {
  slotsPerDay: number;
  days: number;
  teams: number;
  dayMinutes: number;
  options: FormatOption[];
  recommended: FormatOption | null;
  reason: string | null;
}

export interface TournamentPayload {
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  courts: string[];
  zoneCount?: number | null;
  zoneFormat?: TournamentZoneFormat;
  matchDurationMinutes?: number;
  venue?: string;
  pointsScale?: PointsScale;
}

export interface TournamentConflict {
  type: "booking" | "fixed";
  courtId: string;
  date?: string;
  weekday?: number;
  clientName?: string | null;
}

export interface BlockedCourts {
  date: string;
  courtIds: string[];
  tournaments: { _id: string; name: string }[];
}

export type CategorySeeding = "manual" | "shuffle";
export type CategoryStatus = "draft" | "active" | "completed";
export interface TournamentCategory {
  _id: string; name: string; maxTeams: number | null; seeding: CategorySeeding;
  bracketSize: number | null; bracketStale?: boolean; status: CategoryStatus; createdAt?: string;
  registeredCount?: number;
}
// Times a player is NOT available (blocked), as sent by the server.
export interface TeamAvailabilityRange { date: string; start: string; end: string }
// Times a player CAN play on one tournament date. An empty list means not that day.
export interface TeamAvailabilityWindow { start: string; end: string }
export interface TeamAvailabilityDay { date: string; available: TeamAvailabilityWindow[] }
export interface TeamAvailability {
  teamId: string;
  players: { 1: TeamAvailabilityRange[]; 2: TeamAvailabilityRange[] };
}
export interface CategoryPayload { name: string; maxTeams?: number | null; seeding?: CategorySeeding }
export type TeamStatus = "registered" | "withdrawn";
export interface TournamentTeam {
  _id: string; name: string; player1Name: string; player2Name: string;
  player1UserId?: string | null; player2UserId?: string | null;
  player1Phone?: string; player2Phone?: string; seed: number | null; status: TeamStatus;
  availability?: "complete" | "partial" | "none";
}
export interface TeamPayload {
  name?: string; player1Name: string; player2Name: string;
  player1UserId?: string | null; player2UserId?: string | null;
  player1Phone?: string; player2Phone?: string; seed?: number | null; status?: TeamStatus;
}

// Read-only shapes for the P5 bracket UI.
// Games of one set. A third-set super tiebreak is entered as its points (to 10).
export interface SetScore { a: number; b: number; superTiebreak?: boolean }

// Bracket result: set-by-set `sets`, or the legacy set counts scoreA/scoreB.
export interface MatchResultPayload { sets?: SetScore[]; scoreA?: number; scoreB?: number }

export interface TournamentMatch {
  _id: string;
  round: number;
  // Planilla number inside the category; null on matches created before numbering.
  number?: number | null;
  position: number;
  teamA: string | null;
  teamB: string | null;
  winner: string | null;
  scoreA: number | null;
  sets?: SetScore[];
  scoreB: number | null;
  status: MatchStatus;
  court: string | null;
  date: string | null;
  timeSlot: string | null;
}

export interface BracketRound { round: number; matches: TournamentMatch[] }
export interface TournamentBracket { bracketSize: number | null; rounds: BracketRound[] }

export interface RankingRecord { won: number; lost: number }

export interface RankingRow {
  rank: number;
  played: number;
  won: number;
  lost: number;
  points: number;
  opponents: Record<string, RankingRecord>;
}

export interface PairRankingRow extends RankingRow { teamId: string; name: string }
export interface PlayerRankingRow extends RankingRow { userId: string; name: string }

export interface CategoryRanking { pairs: PairRankingRow[]; players: PlayerRankingRow[] }
// The backend normalizes `champion` to a team id or null. Older responses may
// still return the populated team object, so keep both shapes tolerated.
export type ChampionRef = string | { _id?: string | null } | null;
export const resolveChampionId = (champion?: ChampionRef): string | null =>
  champion == null
    ? null
    : typeof champion === "string"
      ? champion
      : (champion._id ?? null);
export interface GenerateBracketResponse extends TournamentBracket {
  bracketSize: number; champion: ChampionRef; drawSeed: number;
}
export interface MatchResultResponse { match: TournamentMatch; champion: ChampionRef }
export interface ScheduleMatchPayload { court: string; date: string; timeSlot: string }

const unwrap = <T>(response: { data?: { data?: T } }): T =>
  response.data?.data as T;

export const tournamentService = {
  listTournaments: async (status?: TournamentStatus): Promise<Tournament[]> => {
    const response = await api.get("/tournaments", {
      params: status ? { status } : undefined,
    });
    return unwrap<Tournament[]>(response);
  },

  getTournament: async (id: string): Promise<Tournament> => {
    const response = await api.get(`/tournaments/${id}`);
    return unwrap<Tournament>(response);
  },

  createTournament: async (payload: TournamentPayload): Promise<Tournament> => {
    const response = await api.post("/tournaments", payload);
    return unwrap<Tournament>(response);
  },

  updateTournament: async (
    id: string,
    payload: Partial<TournamentPayload>,
    confirmConflicts = false,
  ): Promise<Tournament> => {
    const response = await api.put(`/tournaments/${id}`, {
      ...payload,
      confirmConflicts,
    });
    return unwrap<Tournament>(response);
  },

  deleteTournament: async (id: string): Promise<{ _id: string }> => {
    const response = await api.delete(`/tournaments/${id}`);
    return unwrap<{ _id: string }>(response);
  },

  activateTournament: async (
    id: string,
    confirmConflicts = false,
  ): Promise<Tournament> => {
    const response = await api.post(`/tournaments/${id}/activate`, {
      confirmConflicts,
    });
    return unwrap<Tournament>(response);
  },

  completeTournament: async (id: string): Promise<Tournament> => {
    const response = await api.post(`/tournaments/${id}/complete`);
    return unwrap<Tournament>(response);
  },

  cancelTournament: async (id: string): Promise<Tournament> => {
    const response = await api.post(`/tournaments/${id}/cancel`);
    return unwrap<Tournament>(response);
  },

  getBlockedCourts: async (date: string): Promise<BlockedCourts> => {
    const response = await api.get("/tournaments/blocked-courts", {
      params: { date },
    });
    return unwrap<BlockedCourts>(response);
  },

  listCategories: async (tournamentId: string): Promise<TournamentCategory[]> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories`)),
  createCategory: async (tournamentId: string, payload: CategoryPayload): Promise<TournamentCategory> =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories`, payload)),
  updateCategory: async (
    tournamentId: string, categoryId: string, payload: Partial<CategoryPayload>,
  ): Promise<TournamentCategory> =>
    unwrap(await api.put(`/tournaments/${tournamentId}/categories/${categoryId}`, payload)),
  deleteCategory: async (tournamentId: string, categoryId: string): Promise<{ _id: string }> =>
    unwrap(await api.delete(`/tournaments/${tournamentId}/categories/${categoryId}`)),
  listTeams: async (tournamentId: string, categoryId: string): Promise<TournamentTeam[]> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/teams`)),
  createTeam: async (
    tournamentId: string, categoryId: string, payload: TeamPayload,
  ): Promise<TournamentTeam> =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/teams`, payload)),
  updateTeam: async (
    tournamentId: string, categoryId: string, teamId: string, payload: Partial<TeamPayload>,
  ): Promise<TournamentTeam> =>
    unwrap(await api.put(`/tournaments/${tournamentId}/categories/${categoryId}/teams/${teamId}`, payload)),
  withdrawTeam: async (tournamentId: string, categoryId: string, teamId: string): Promise<TournamentTeam> =>
    unwrap(await api.put(`/tournaments/${tournamentId}/categories/${categoryId}/teams/${teamId}`, { status: "withdrawn" })),
  deleteTeam: async (tournamentId: string, categoryId: string, teamId: string): Promise<{ _id: string }> =>
    unwrap(await api.delete(`/tournaments/${tournamentId}/categories/${categoryId}/teams/${teamId}`)),
  getTeamAvailability: async (tournamentId: string, categoryId: string, teamId: string): Promise<TeamAvailability> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/teams/${teamId}/availability`)),
  saveTeamAvailability: async (
    tournamentId: string, categoryId: string, teamId: string, player: 1 | 2, days: TeamAvailabilityDay[],
  ): Promise<TeamAvailability> =>
    unwrap(await api.put(`/tournaments/${tournamentId}/categories/${categoryId}/teams/${teamId}/availability/${player}`, { days })),

  getBracket: async (tournamentId: string, categoryId: string): Promise<TournamentBracket> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/bracket`)),

  getRanking: async (tournamentId: string, categoryId: string): Promise<CategoryRanking> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/ranking`)),

  generateBracket: async (tournamentId: string, categoryId: string): Promise<GenerateBracketResponse> =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/bracket`, {})),

  // Admin swap of two first-round slots (match id + side A/B). Refused once a match is played.
  swapBracketSlots: async (
    tournamentId: string, categoryId: string,
    first: { matchId: string; slot: "A" | "B" }, second: { matchId: string; slot: "A" | "B" },
  ) => unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/bracket/swap`, { first, second })),

  deleteBracket: async (tournamentId: string, categoryId: string): Promise<{ _id: string }> =>
    unwrap(await api.delete(`/tournaments/${tournamentId}/categories/${categoryId}/bracket`)),

  recordResult: async (
    tournamentId: string, categoryId: string, matchId: string, payload: MatchResultPayload,
  ): Promise<MatchResultResponse> =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/matches/${matchId}/result`, payload)),

  updateResult: async (
    tournamentId: string, matchId: string, payload: MatchResultPayload,
  ): Promise<MatchResultResponse> =>
    unwrap(await api.put(`/tournaments/${tournamentId}/matches/${matchId}/result`, payload)),

  clearResult: async (tournamentId: string, categoryId: string, matchId: string): Promise<TournamentMatch> =>
    unwrap(await api.delete(`/tournaments/${tournamentId}/categories/${categoryId}/matches/${matchId}/result`)),

  scheduleMatch: async (
    tournamentId: string, categoryId: string, matchId: string, payload: ScheduleMatchPayload,
  ): Promise<TournamentMatch> =>
    unwrap(await api.put(`/tournaments/${tournamentId}/categories/${categoryId}/matches/${matchId}/schedule`, payload)),

  getZones: async (tournamentId: string, categoryId: string): Promise<ZonePhase> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/zones`)),

  formatPlan: async (tournamentId: string, categoryId: string, dayMinutes: number): Promise<FormatPlan> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/format-plan`, { params: { dayMinutes } })),

  seedProposal: async (tournamentId: string, categoryId: string): Promise<{ rows: SeedProposalRow[] }> =>
    unwrap(await api.get(`/tournaments/${tournamentId}/categories/${categoryId}/seeds/proposal`)),

  applySeeds: async (tournamentId: string, categoryId: string, seeds: { teamId: string; seed: number }[]) =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/seeds`, { seeds })),

  // Admin move: rebuilds the two zones round robin. Refused once they have played or scheduled matches.
  moveZoneTeam: async (tournamentId: string, categoryId: string, teamId: string, toZone: string) =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/zones/move`, { teamId, toZone })),

  // zoneSizes is optional; omitted, the server puts the extra teams in the last zones.
  generateZones: async (tournamentId: string, categoryId: string, zoneSizes?: number[]) =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/zones`, zoneSizes ? { zoneSizes } : {})),

  recordZoneResult: async (
    tournamentId: string, categoryId: string, matchId: string, result: ZoneResultPayload,
  ) => unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/zone-matches/${matchId}/result`, result)),

  setZoneDraw: async (tournamentId: string, categoryId: string, zone: string, order: string[]) =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/zones/${zone}/draw`, { order })),

  generatePlayoff: async (tournamentId: string, categoryId: string) =>
    unwrap(await api.post(`/tournaments/${tournamentId}/categories/${categoryId}/playoff`, {})),

  proposeSchedule: async (tournamentId: string): Promise<ProposalSummary> =>
    unwrap(await api.post(`/tournaments/${tournamentId}/schedule/propose`, {})),

  confirmScheduledMatch: async (tournamentId: string, kind: ScheduleKind, matchId: string) =>
    unwrap(await api.post(`/tournaments/${tournamentId}/schedule/${kind}/${matchId}/confirm`, {})),

  pickScheduledMatch: async (
    tournamentId: string, kind: ScheduleKind, matchId: string, pick: ScheduledPickPayload,
  ): Promise<PickScheduledResponse> =>
    unwrap(await api.post(`/tournaments/${tournamentId}/schedule/${kind}/${matchId}/pick`, pick)),
};

export type ScheduleKind = "zone" | "playoff";

export interface ZoneResultPayload {
  // Set-by-set detail; when sent, the set counts and games below are derived by the server.
  sets?: SetScore[];
  setsA?: number;
  setsB?: number;
  gamesA?: number | null;
  gamesB?: number | null;
}

export interface ScheduledPickPayload {
  date: string;
  startTime: string;
  court: string;
}

export interface PickScheduledResponse {
  match: unknown;
  warning: string | null;
}

export interface ProposedScheduleRow {
  kind: ScheduleKind;
  matchId: string;
  category: string;
  teamA: string;
  teamB: string;
  status: "proposed" | "pending";
  date: string | null;
  start: string | null;
  end: string | null;
  court: string | null;
  courtName: string;
  reason: string | null;
}

export interface ProposalSummary {
  proposed: number;
  unverified: number;
  pending: { kind: ScheduleKind; matchId: string; reason: string }[];
  schedule: ProposedScheduleRow[];
}

export interface ZoneStandingRow {
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  setDiff: number;
  gameDiff: number | null;
  needsDraw: boolean;
  position: number;
}

export interface ZoneMatchRow {
  _id: string;
  zone: string;
  teamA: string;
  teamB: string;
  status: "pending" | "played";
  setsA: number | null;
  setsB: number | null;
  sets?: SetScore[];
  number?: number | null;
  scheduleStatus: "unscheduled" | "proposed" | "confirmed" | "pending";
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  court: string | null;
}

export interface PlayoffMatchRow {
  _id: string;
  round: number;
  position: number;
  teamA: string;
  teamB: string;
  status: string;
  scheduleStatus: "unscheduled" | "proposed" | "confirmed" | "pending";
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  court: string | null;
}

export interface ZonePhase {
  zones: { name: string; complete: boolean; standings: ZoneStandingRow[] }[];
  matches: ZoneMatchRow[];
  playoff: PlayoffMatchRow[];
}
