import { Spinner } from "@heroui/react";
import { useQuery } from "@tanstack/react-query";

import { tournamentService, type RankingRow } from "../../../services/tournamentService";

type CategoryRankingProps = {
  tournamentId: string;
  categoryId: string;
};

type RankingRowWithName = RankingRow & { name: string };

const RankingTable = <T extends RankingRowWithName>({
  caption,
  emptyMessage,
  rows,
  idOf,
}: {
  caption: string;
  emptyMessage: string;
  rows: T[];
  idOf: (row: T) => string;
}) => {
  // Opponents are recorded by id; resolve them to names from the same table.
  const labelFor = (id: string) => {
    const match = rows.find((row) => idOf(row) === id);
    return match ? match.name : "Rival";
  };

  if (rows.length === 0) {
    return <p className="text-sm text-on-surface-variant">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-black/5 dark:border-white/5">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-dark-200 text-xs uppercase tracking-wider text-on-surface-variant">
          <tr>
            <th scope="col" className="px-3 py-2 text-left">#</th>
            <th scope="col" className="px-3 py-2 text-left">Nombre</th>
            <th scope="col" className="px-3 py-2 text-right">PJ</th>
            <th scope="col" className="px-3 py-2 text-right">G</th>
            <th scope="col" className="px-3 py-2 text-right">P</th>
            <th scope="col" className="px-3 py-2 text-right">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const opponents = Object.entries(row.opponents);
            return (
              <tr key={idOf(row)} className="border-t border-black/5 dark:border-white/5 align-top">
                <td className="px-3 py-2 font-bold">{row.rank}</td>
                <td className="px-3 py-2">
                  <div className="font-bold text-foreground">{row.name}</div>
                  {opponents.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs text-on-surface-variant">
                      {opponents.map(([opponentId, record]) => (
                        <li key={opponentId}>
                          vs {labelFor(opponentId)}: {record.won}-{record.lost}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-3 py-2 text-right">{row.played}</td>
                <td className="px-3 py-2 text-right">{row.won}</td>
                <td className="px-3 py-2 text-right">{row.lost}</td>
                <td className="px-3 py-2 text-right font-black">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export const CategoryRanking = ({ tournamentId, categoryId }: CategoryRankingProps) => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["tournaments", tournamentId, "categories", categoryId, "ranking"],
    queryFn: () => tournamentService.getRanking(tournamentId, categoryId),
    retry: 1,
  });

  if (isLoading) return <div className="flex justify-center py-10"><Spinner color="primary" /></div>;
  if (isError || !data) {
    return <p className="text-sm text-danger">No pudimos cargar el ranking. Reintentá en unos segundos.</p>;
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h3 className="text-sm font-black uppercase tracking-wider text-on-surface-variant">Parejas</h3>
        <RankingTable caption="Ranking de parejas" emptyMessage="Todavía no hay partidos jugados en esta categoría." rows={data.pairs} idOf={(row) => row.teamId} />
      </section>
      <section className="space-y-3">
        <h3 className="text-sm font-black uppercase tracking-wider text-on-surface-variant">Jugadores</h3>
        <p className="text-xs text-on-surface-variant">Solo aparecen los jugadores vinculados a un cliente del club.</p>
        <RankingTable caption="Ranking de jugadores" emptyMessage="Todavía no hay jugadores vinculados con partidos jugados." rows={data.players} idOf={(row) => row.userId} />
      </section>
    </div>
  );
};
