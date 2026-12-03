import { Chip, Spinner } from "@heroui/react";
import { ArrowLeft, CalendarDays, CalendarClock, ChevronRight, Clock, GitBranch, MapPin } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import {
  usePublicTournament,
  type PublicCategory,
  type PublicMatch,
  type PublicScheduledMatch,
} from "./api";

type Tab = "llaves" | "programacion";

const SECTION_ITEMS = [
  {
    key: "llaves" as Tab,
    title: "Llaves",
    description: "Cuadro de eliminación y resultados de cada categoría",
    icon: GitBranch,
  },
  {
    key: "programacion" as Tab,
    title: "Programación",
    description: "Día, hora y cancha de todos los partidos",
    icon: CalendarClock,
  },
];

const roundLabel = (round: number, totalRounds: number) =>
  round === totalRounds ? "Final" : round === totalRounds - 1 ? "Semifinal" : `Ronda ${round}`;

const MatchBox = ({
  match,
  teamNames,
}: {
  match: PublicMatch;
  teamNames: Map<string, string>;
}) => {
  const nameOf = (id: string | null) => (id ? teamNames.get(id) ?? "Por definir" : "Por definir");
  const played = match.status === "played";
  const rows = [
    { id: match.teamA, score: match.scoreA },
    { id: match.teamB, score: match.scoreB },
  ];
  return (
    <div className="w-56 shrink-0 overflow-hidden rounded-2xl bg-surface-container">
      {rows.map((row, index) => {
        const isWinner = played && match.winner !== null && row.id === match.winner;
        return (
          <div
            key={index}
            className={`flex items-center justify-between gap-2 px-3 py-2.5 text-sm ${
              index === 0 ? "border-b border-outline-variant" : ""
            } ${isWinner ? "bg-primary/10" : ""}`}
          >
            <span className={`truncate ${isWinner ? "font-black text-primary" : row.id ? "text-foreground" : "text-outline"}`}>
              {nameOf(row.id)}
            </span>
            {played && (
              <span className={`shrink-0 font-black tabular-nums ${isWinner ? "text-primary" : "text-on-surface-variant"}`}>
                {row.score ?? "-"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};

const BracketPanel = ({ category }: { category: PublicCategory }) => {
  const teamNames = useMemo(
    () => new Map(category.teams.map((team) => [team._id, team.name])),
    [category.teams],
  );
  const rounds = category.bracket.rounds;
  const totalRounds = rounds.length;

  if (totalRounds === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-outline-variant p-8 text-center">
        <p className="font-bold">La llave todavía no está publicada</p>
        <p className="mt-1 text-sm text-on-surface-variant">Cuando se sortee, vas a verla acá.</p>
      </div>
    );
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2">
      <div className="flex gap-6">
        {rounds.map((round) => (
          <div key={round.round} className="flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              {roundLabel(round.round, totalRounds)}
            </p>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {round.matches.map((match) => (
                <MatchBox key={match._id} match={match} teamNames={teamNames} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const dayLabel = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-");
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return date.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric" });
};

const ScheduleList = ({ schedule }: { schedule: PublicScheduledMatch[] }) => {
  const days = useMemo(() => [...new Set(schedule.map((match) => match.date))].sort(), [schedule]);
  const [pickedDay, setPickedDay] = useState<string | null>(null);

  if (schedule.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-outline-variant p-8 text-center">
        <p className="font-bold">Todavía no hay partidos programados</p>
        <p className="mt-1 text-sm text-on-surface-variant">Los horarios se publican cuando se asignan las canchas.</p>
      </div>
    );
  }

  const day = pickedDay && days.includes(pickedDay) ? pickedDay : days[0];
  const dayMatches = schedule
    .filter((match) => match.date === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.court.localeCompare(b.court));

  // One group per time window, so the phone shows what plays at the same time.
  const slots = new Map<string, PublicScheduledMatch[]>();
  for (const match of dayMatches) {
    const key = `${match.startTime}-${match.endTime}`;
    if (!slots.has(key)) slots.set(key, []);
    slots.get(key)?.push(match);
  }

  return (
    <div>
      <div role="tablist" aria-label="Día del torneo" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
        {days.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={value === day}
            onClick={() => setPickedDay(value)}
            className={`min-h-[44px] shrink-0 rounded-xl px-4 text-sm font-semibold capitalize ${
              value === day ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"
            }`}
          >
            {dayLabel(value)}
          </button>
        ))}
      </div>

      {[...slots.entries()].map(([key, matches]) => (
        <section key={key} className="mb-5">
          <div className="mb-2 flex items-center justify-between px-1 text-sm">
            <span className="flex items-center gap-1.5 font-bold tabular-nums">
              <Clock size={14} aria-hidden="true" className="text-primary" />
              {key.replace("-", " a ")}
            </span>
            <span className="text-xs text-on-surface-variant">
              {matches.length === 1 ? "1 partido" : `${matches.length} partidos`}
            </span>
          </div>
          <ul className="space-y-2">
            {matches.map((match) => {
              const played = match.status === "played";
              return (
                <li key={match._id} className="rounded-2xl bg-surface-container p-3.5">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="flex items-center gap-1 rounded-lg bg-surface-container-high px-2 py-1">
                      <MapPin size={12} aria-hidden="true" />
                      {match.court}
                    </span>
                    <span className="rounded-lg bg-surface px-2 py-1 text-on-surface-variant">{match.phase}</span>
                  </div>
                  <p className="text-sm font-bold text-foreground">{match.teamA}</p>
                  <p className="text-sm font-bold text-foreground">{match.teamB}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-on-surface-variant">{match.category}</span>
                    {played ? (
                      <Chip size="sm" variant="flat" color="success">
                        {match.scoreA} - {match.scoreB}
                      </Chip>
                    ) : (
                      <Chip size="sm" variant="flat" color="success">
                        Confirmado
                      </Chip>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

export const PublicTournamentPage = () => {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const { data, isLoading, isError } = usePublicTournament(slug, id);
  // The section lives in the URL, so the phone's back button returns to the menu.
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("seccion");
  const tab: Tab | null = requested === "llaves" || requested === "programacion" ? requested : null;
  const [categoryId, setCategoryId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <Spinner color="primary" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
        <p className="font-bold">No encontramos este torneo.</p>
        <Link to={`/reservar/${slug}/torneos`} className="text-sm font-semibold text-primary">
          Volver a torneos
        </Link>
      </div>
    );
  }

  const { tournament, categories, schedule } = data;
  const activeCategory = categories.find((category) => category._id === categoryId) ?? categories[0];

  return (
    <div className="min-h-[100dvh] bg-background text-foreground font-sans">
      <div
        className={`mx-auto flex min-h-[100dvh] w-full flex-col px-4 pb-10 pt-5 ${
          tab === "llaves" ? "max-w-md lg:max-w-4xl" : "max-w-md"
        }`}
      >
        {tab === null ? (
          <Link
            to={`/reservar/${slug}/torneos`}
            className="mb-3 inline-flex min-h-[44px] -my-2 items-center gap-1.5 self-start text-sm font-semibold text-primary hover:opacity-80"
          >
            <ArrowLeft size={20} aria-hidden="true" /> Volver a torneos
          </Link>
        ) : (
          <Link
            to={`/reservar/${slug}/torneos/${id}`}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Secciones del torneo
          </Link>
        )}

        <header className="mb-6 flex flex-col gap-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">Torneo</span>
          <h1 className="text-[30px] font-black leading-[1.1] tracking-tight">{tournament.name}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-xs font-medium text-on-surface-variant">
            <span className="flex items-center gap-1.5">
              <CalendarDays size={16} aria-hidden="true" className="text-primary" />
              {tournament.startDate.slice(0, 10).split("-").reverse().join("/")}
              {tournament.endDate.slice(0, 10) !== tournament.startDate.slice(0, 10) &&
                ` → ${tournament.endDate.slice(0, 10).split("-").reverse().join("/")}`}
            </span>
            {tournament.courts.length > 0 && (
              <span className="flex items-center gap-1.5">
                <MapPin size={16} aria-hidden="true" className="text-primary" />
                {tournament.courts.join(", ")}
              </span>
            )}
          </div>
          <div className="pt-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                tournament.status === "in_progress" ? "bg-primary/15 text-primary" : "bg-emerald-500/15 text-emerald-700"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${tournament.status === "in_progress" ? "bg-primary" : "bg-emerald-600"}`} />
              {tournament.status === "in_progress" ? "En curso" : "Finalizado"}
            </span>
          </div>
        </header>

        {tab === null && (
          <>
            <nav aria-label="Secciones del torneo">
              <ul className="flex flex-col gap-3">
                {SECTION_ITEMS.map((item) => (
                  <li key={item.key}>
                    <Link
                      to={`?seccion=${item.key}`}
                      className="group flex items-center gap-3.5 rounded-2xl bg-surface-container-low p-4 shadow-sm transition-all hover:bg-surface-container active:scale-[0.99]"
                    >
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                        <item.icon size={24} aria-hidden="true" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-base font-bold leading-snug text-foreground">{item.title}</span>
                        <span className="line-clamp-2 text-xs text-on-surface-variant">{item.description}</span>
                      </span>
                      <ChevronRight size={22} aria-hidden="true" className="shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-6 flex flex-col items-center gap-2">
              <Link
                to={`/reservar/${slug}/torneos/${id}/mis-horarios`}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-background px-4 text-sm font-bold text-primary shadow-[inset_0_0_0_1.5px_currentColor] transition-all hover:bg-primary/5 active:scale-[0.99]"
              >
                <Clock size={20} aria-hidden="true" />
                Mis horarios
              </Link>
              <p className="text-center text-xs text-on-surface-variant">Cargá los horarios en que no podés jugar.</p>
            </div>
          </>
        )}

        {tab === "llaves" && (
          <>
            {categories.length > 1 && (
              <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {categories.map((category) => (
                  <button
                    key={category._id}
                    type="button"
                    onClick={() => setCategoryId(category._id)}
                    aria-pressed={activeCategory?._id === category._id}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${
                      activeCategory?._id === category._id
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            )}
            {categories.length === 0 ? (
              <p className="text-sm text-on-surface-variant">Este torneo todavía no tiene categorías.</p>
            ) : (
              activeCategory && (
                <>
                  <h2 className="mb-3 text-lg font-black">{activeCategory.name}</h2>
                  <BracketPanel category={activeCategory} />
                </>
              )
            )}
          </>
        )}

        {tab === "programacion" && (
          <>
            {categories.length > 1 && (
              <p className="mb-3 text-xs text-on-surface-variant">Mostrando todas las categorías.</p>
            )}
            <Link
              to={`/reservar/${slug}/torneos/${id}/mis-horarios`}
              className="mb-4 flex items-center justify-between rounded-2xl bg-surface-container px-4 py-3 text-sm font-semibold"
            >
              <span>Cargar los horarios de mi pareja</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
            <ScheduleList schedule={schedule} />
          </>
        )}
      </div>
    </div>
  );
};
