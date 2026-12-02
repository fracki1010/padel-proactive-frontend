import { Chip, Spinner } from "@heroui/react";
import { ArrowLeft, CalendarDays, ChevronRight, MapPin, Trophy } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { usePublicTournaments, type PublicTournamentSummary } from "./api";

const formatRange = (start: string, end: string) => {
  const format = (value: string) => {
    const [year, month, day] = value.slice(0, 10).split("-");
    return `${day}/${month}/${year}`;
  };
  return start.slice(0, 10) === end.slice(0, 10) ? format(start) : `${format(start)} → ${format(end)}`;
};

const statusMeta = {
  in_progress: { label: "En curso", color: "primary" as const },
  finished: { label: "Finalizado", color: "success" as const },
};

const TournamentCard = ({ slug, tournament }: { slug: string; tournament: PublicTournamentSummary }) => (
  <li>
    <Link
      to={`/reservar/${slug}/torneos/${tournament._id}`}
      className="group flex items-center gap-4 rounded-2xl bg-surface-container p-4 transition-colors hover:bg-surface-container-high"
    >
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
        <Trophy size={22} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-bold text-foreground">{tournament.name}</p>
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
          <CalendarDays size={13} aria-hidden="true" />
          {formatRange(tournament.startDate, tournament.endDate)}
        </p>
        {tournament.courts.length > 0 && (
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-on-surface-variant">
            <MapPin size={13} aria-hidden="true" />
            {tournament.courts.join(", ")}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Chip size="sm" variant="flat" color={statusMeta[tournament.status].color}>
          {statusMeta[tournament.status].label}
        </Chip>
        <ChevronRight size={18} aria-hidden="true" className="text-outline transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  </li>
);

export const PublicTournamentsPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: tournaments = [], isLoading, isError } = usePublicTournaments(slug);

  return (
    <div className="min-h-[100dvh] bg-background text-foreground font-sans">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 pb-10 pt-5">
        <Link
          to={`/reservar/${slug}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Volver al club
        </Link>

        <header className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Torneos</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Torneos del club</h1>
          <p className="mt-1.5 text-sm text-on-surface-variant">Llaves, programación y resultados de cada torneo.</p>
        </header>

        <Link
          to={`/reservar/${slug}/ranking`}
          className="mb-5 flex items-center justify-between rounded-2xl bg-primary px-4 py-3.5 text-on-primary"
        >
          <span className="flex items-center gap-2.5 font-bold">
            <Trophy size={18} aria-hidden="true" /> Ranking de jugadores
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>

        {isLoading && (
          <div className="flex justify-center py-16">
            <Spinner color="primary" />
          </div>
        )}

        {isError && (
          <p className="rounded-2xl bg-danger/10 p-4 text-sm text-danger">No pudimos cargar los torneos.</p>
        )}

        {!isLoading && !isError && tournaments.length === 0 && (
          <div className="rounded-2xl border border-dashed border-outline-variant p-8 text-center">
            <p className="font-bold">Todavía no hay torneos</p>
            <p className="mt-1 text-sm text-on-surface-variant">Cuando el club publique uno, lo vas a ver acá.</p>
          </div>
        )}

        {tournaments.length > 0 && (
          <ul className="space-y-2.5">
            {tournaments.map((tournament) => (
              <TournamentCard key={tournament._id} slug={slug ?? ""} tournament={tournament} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
