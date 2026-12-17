import type { SetScore } from "../../../services/tournamentService";

// One row per set, both sides entered as games. Empty rows mean that set was not played.
export type SetRow = { a: string; b: string };

export const emptySetRows = (): SetRow[] => [
  { a: "", b: "" },
  { a: "", b: "" },
  { a: "", b: "" },
];

export const setRowsFromSets = (sets?: SetScore[]): SetRow[] => {
  const rows = emptySetRows();
  (sets ?? []).slice(0, rows.length).forEach((set, index) => {
    rows[index] = { a: String(set.a), b: String(set.b) };
  });
  return rows;
};

// Played sets must come first and be complete on both sides.
export const toSetPayload = (rows: SetRow[]): { sets: SetScore[] } | { error: string } => {
  const sets: SetScore[] = [];
  for (const row of rows) {
    if (row.a === "" && row.b === "") break;
    const a = Number(row.a);
    const b = Number(row.b);
    if (row.a === "" || row.b === "" || !Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
      return { error: "Cada set necesita los juegos de las dos parejas." };
    }
    sets.push({ a, b });
  }
  if (rows.slice(sets.length).some((row) => row.a !== "" || row.b !== "")) {
    return { error: "Cargá los sets en orden, sin saltear ninguno." };
  }
  return { sets };
};
