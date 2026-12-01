import { useQuery } from "@tanstack/react-query";

import { publicApi } from "../../services/publicService";

export type PublicTournamentStatus = "in_progress" | "finished";

export interface PublicTournamentSummary {
  _id: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  status: PublicTournamentStatus;
  courts: string[];
}

export interface PublicTeam {
  _id: string;
  name: string;
  player1Name: string;
  player2Name: string;
  seed: number | null;
  status: "registered" | "withdrawn";
}

export interface PublicMatch {
  _id: string;
  round: number;
  position: number;
  teamA: string | null;
  teamB: string | null;
  winner: string | null;
  scoreA: number | null;
  scoreB: number | null;
  status: "pending" | "ready" | "played" | "bye";
}

export interface PublicCategory {
  _id: string;
  name: string;
  status: "draft" | "active" | "completed";
  teams: PublicTeam[];
  bracket: { bracketSize: number | null; rounds: { round: number; matches: PublicMatch[] }[] };
}

export interface PublicScheduledMatch {
  _id: string;
  date: string;
  startTime: string;
  endTime: string;
  court: string;
  category: string;
  round: number;
  teamA: string;
  teamB: string;
  status: PublicMatch["status"];
  scoreA: number | null;
  scoreB: number | null;
  winner: string | null;
  teamAId: string | null;
  teamBId: string | null;
}

export interface PublicTournamentDetail {
  tournament: PublicTournamentSummary;
  categories: PublicCategory[];
  schedule: PublicScheduledMatch[];
}

export interface PublicRankingOpponent {
  name: string;
  won: number;
  lost: number;
}

export interface PublicRankingRow {
  userId: string;
  rank: number;
  name: string;
  tournaments: number;
  played: number;
  won: number;
  lost: number;
  points: number;
  opponents: PublicRankingOpponent[];
}

export const publicTournamentKeys = {
  list: (slug: string) => ["public", slug, "tournaments"] as const,
  detail: (slug: string, id: string) => ["public", slug, "tournaments", id] as const,
  ranking: (slug: string) => ["public", slug, "ranking"] as const,
};

const unwrap = <T,>(response: { data: { data: T } }): T => response.data.data;

export const usePublicTournaments = (slug?: string) =>
  useQuery({
    queryKey: publicTournamentKeys.list(slug ?? ""),
    queryFn: async () =>
      unwrap<PublicTournamentSummary[]>(await publicApi.get(`/public/${slug}/tournaments`)),
    enabled: Boolean(slug),
    staleTime: 30_000,
  });

export const usePublicTournament = (slug?: string, id?: string) =>
  useQuery({
    queryKey: publicTournamentKeys.detail(slug ?? "", id ?? ""),
    queryFn: async () =>
      unwrap<PublicTournamentDetail>(await publicApi.get(`/public/${slug}/tournaments/${id}`)),
    enabled: Boolean(slug && id),
    staleTime: 30_000,
  });

export const usePublicRanking = (slug?: string) =>
  useQuery({
    queryKey: publicTournamentKeys.ranking(slug ?? ""),
    queryFn: async () =>
      unwrap<PublicRankingRow[]>(await publicApi.get(`/public/${slug}/ranking`)),
    enabled: Boolean(slug),
    staleTime: 30_000,
  });
