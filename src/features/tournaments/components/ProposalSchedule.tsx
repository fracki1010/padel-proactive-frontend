import type { ProposedScheduleRow } from "../../../services/tournamentService";

type ProposalScheduleProps = {
  rows: ProposedScheduleRow[];
};

const reasonLabel: Record<string, string> = {
  no_court: "sin cancha libre",
  no_common_time: "sin horario común",
};

// Every category of the tournament in one list: the proposed day and time, the court,
// and which pending matches are still missing a slot and why.
export const ProposalSchedule = ({ rows }: ProposalScheduleProps) => {
  const sorted = [...rows].sort((a, b) =>
    (a.date ?? "9999").localeCompare(b.date ?? "9999") || (a.start ?? "99:99").localeCompare(b.start ?? "99:99"),
  );
  return (
    <div className="space-y-2 rounded-xl bg-default-100 p-3">
      <p className="text-sm font-bold">Horarios de todas las categorías del torneo</p>
      <ul className="space-y-1 text-sm">
        {sorted.map((row) => (
          <li key={`${row.kind}:${row.matchId}`}>
            {row.status === "proposed"
              ? `${row.date} ${row.start}–${row.end} · ${row.courtName || "cancha"} · ${row.category} · ${row.teamA} vs ${row.teamB}`
              : `Pendiente · ${row.category} · ${row.teamA} vs ${row.teamB} · ${reasonLabel[row.reason ?? ""] ?? "sin horario"}`}
          </li>
        ))}
      </ul>
    </div>
  );
};
