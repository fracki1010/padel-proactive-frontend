import { Chip, Input, Spinner } from "@heroui/react";
import { ArrowLeft, ChevronDown, Search, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { usePublicRanking, type PublicRankingRow } from "./api";

const medalClass = (rank: number) =>
  rank === 1
    ? "bg-primary text-on-primary"
    : rank === 2
      ? "bg-surface-container-highest text-foreground"
      : rank === 3
        ? "bg-surface-container-high text-foreground"
        : "bg-transparent text-on-surface-variant";

const PlayerRow = ({ row, expanded, onToggle }: { row: PublicRankingRow; expanded: boolean; onToggle: () => void }) => (
  <li className="overflow-hidden rounded-2xl bg-surface-container">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black ${medalClass(row.rank)}`}
      >
        {row.rank}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-foreground">{row.name}</p>
        <p className="mt-0.5 text-xs text-on-surface-variant">
          {row.tournaments} {row.tournaments === 1 ? "torneo" : "torneos"} · {row.won}G {row.lost}P
        </p>
      </div>
      <div className="text-right">
        <p className="text-2xl font-black leading-none text-primary tabular-nums">{row.points}</p>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-outline">pts</p>
      </div>
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={`shrink-0 text-outline transition-transform ${expanded ? "rotate-180" : ""}`}
      />
    </button>

    {expanded && (
      <div className="border-t border-outline-variant px-4 pb-4 pt-3">
        <div className="mb-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Partidos", value: row.played },
            { label: "Ganados", value: row.won },
            { label: "Perdidos", value: row.lost },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl bg-surface-container-high py-2">
              <p className="text-lg font-black text-foreground tabular-nums">{stat.value}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-outline">{stat.label}</p>
            </div>
          ))}
        </div>
        {row.opponents.length > 0 ? (
          <>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Contra quién jugó
            </p>
            <ul className="space-y-1.5">
              {row.opponents.map((opponent) => (
                <li
                  key={opponent.name}
                  className="flex items-center justify-between rounded-lg bg-surface-container-high px-3 py-2 text-sm"
                >
                  <span className="truncate text-foreground">{opponent.name}</span>
                  <span className="shrink-0 font-bold tabular-nums text-on-surface-variant">
                    {opponent.won}-{opponent.lost}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-on-surface-variant">Todavía no tiene rivales registrados.</p>
        )}
      </div>
    )}
  </li>
);

const Podium = ({ rows }: { rows: PublicRankingRow[] }) => {
  const [first, second, third] = rows;
  const slots = [second, first, third];
  return (
    <div className="grid grid-cols-3 items-end gap-2 pt-2">
      {slots.map((row, index) => {
        if (!row) return <div key={index} />;
        const isFirst = row.rank === 1;
        return (
          <div
            key={row.userId}
            className={`flex flex-col items-center rounded-2xl px-2 pb-4 pt-5 text-center ${
              isFirst ? "bg-primary/15 ring-1 ring-primary/40" : "bg-surface-container"
            }`}
          >
            {isFirst && <Trophy size={22} className="mb-1 text-primary" aria-hidden="true" />}
            <span
              className={`mb-2 grid h-10 w-10 place-items-center rounded-full font-black ${medalClass(row.rank)}`}
            >
              {row.rank}
            </span>
            <p className="line-clamp-2 min-h-[2.5rem] text-sm font-bold text-foreground">{row.name}</p>
            <p className="mt-1 text-2xl font-black text-primary tabular-nums">{row.points}</p>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-outline">pts</p>
          </div>
        );
      })}
    </div>
  );
};

export const PublicRankingPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: allRows = [], isLoading, isError } = usePublicRanking(slug);
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // The server sends rows already ordered by level, so the first category is the highest one.
  const categories = useMemo(() => [...new Set(allRows.map((row) => row.category))], [allRows]);
  const activeCategory = selectedCategory && categories.includes(selectedCategory) ? selectedCategory : categories[0];
  const rows = useMemo(() => allRows.filter((row) => row.category === activeCategory), [allRows, activeCategory]);

  const term = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (term ? rows.filter((row) => row.name.toLowerCase().includes(term)) : rows),
    [rows, term],
  );

  // The podium already shows the top three, so the list starts at rank 4 unless a search is active.
  const listRows = term ? filtered : filtered.slice(3);
  const topThree = rows.slice(0, 3);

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
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Ranking del club</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Jugadores</h1>
          <p className="mt-1.5 text-sm text-on-surface-variant">
            Cada victoria suma 3 puntos. Mientras más torneos juegues, más puntos acumulás.
          </p>
        </header>

        {isLoading && (
          <div className="flex justify-center py-16">
            <Spinner color="primary" />
          </div>
        )}

        {isError && (
          <p className="rounded-2xl bg-danger/10 p-4 text-sm text-danger">
            No pudimos cargar el ranking. Probá de nuevo en unos minutos.
          </p>
        )}

        {!isLoading && !isError && rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-outline-variant p-8 text-center">
            <Trophy size={28} className="mx-auto mb-3 text-outline" aria-hidden="true" />
            <p className="font-bold">Todavía no hay resultados</p>
            <p className="mt-1 text-sm text-on-surface-variant">
              Cuando se jueguen partidos de torneos del club, vas a ver el ranking acá.
            </p>
          </div>
        )}

        {rows.length > 0 && (
          <>
            {categories.length > 1 && (
              <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Elegí la categoría">
                {categories.map((category) => {
                  const isActive = category === activeCategory;
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setSelectedCategory(category);
                        setExpandedId(null);
                      }}
                      className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                        isActive ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            )}

            <Podium rows={topThree} />

            <div className="mt-6">
              <Input
                placeholder="Buscar jugador"
                aria-label="Buscar jugador"
                value={query}
                onValueChange={setQuery}
                variant="bordered"
                startContent={<Search size={16} className="text-outline" aria-hidden="true" />}
                classNames={{ input: "text-base", inputWrapper: "bg-surface-container border-outline-variant" }}
              />
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-on-surface-variant">
              <span>{filtered.length} {filtered.length === 1 ? "jugador" : "jugadores"}</span>
              <Chip size="sm" variant="flat" color="primary">Tocá un jugador para ver detalle</Chip>
            </div>

            <ul className="mt-3 space-y-2">
              {listRows.map((row) => (
                <PlayerRow
                  key={row.userId}
                  row={row}
                  expanded={expandedId === row.userId}
                  onToggle={() => setExpandedId(expandedId === row.userId ? null : row.userId)}
                />
              ))}
            </ul>

            {filtered.length === 0 && (
              <p className="py-8 text-center text-sm text-on-surface-variant">No encontramos jugadores con ese nombre.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
};
