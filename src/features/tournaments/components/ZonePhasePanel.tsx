import { Button, Input, Select, SelectItem } from "@heroui/react";
import { useState } from "react";

import { fieldSelectClassNames } from "../../../components/ui/fieldStyles";

import { getErrorMessage } from "../../../services/apiError";
import type {
  ProposalSummary,
  ScheduleKind,
  Tournament,
  ZoneMatchRow,
  ZonePhase,
  TournamentZoneFormat,
} from "../../../services/tournamentService";
import {
  useConfirmScheduledMatch,
  useGeneratePlayoff,
  useGenerateZones,
  usePickScheduledMatch,
  useProposeSchedule,
  useRecordZoneResult,
  useSetZoneDraw,
  useUpdateTournament,
  useZones,
} from "../hooks/useTournaments";

interface ZonePhasePanelProps {
  tournament: Tournament;
  categoryId: string;
  courts: { _id: string; name: string }[];
}

type Feedback = { tone: "success" | "danger"; text: string } | null;

const feedbackClass = (tone: "success" | "danger") =>
  tone === "success" ? "text-success" : "text-danger";

const dayLabel = (value: string | null) => {
  if (!value) return "";
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
};

// Admin-side zone format, zone standings, zone results, playoff and the
// automatic schedule proposal. Players never see this panel.
export const ZonePhasePanel = ({ tournament, categoryId, courts }: ZonePhasePanelProps) => {
  const tournamentId = tournament._id;
  const zonesQuery = useZones(tournamentId, categoryId);
  const updateTournament = useUpdateTournament();
  const generateZones = useGenerateZones(tournamentId, categoryId);
  const recordResult = useRecordZoneResult(tournamentId, categoryId);
  const generatePlayoff = useGeneratePlayoff(tournamentId, categoryId);
  const propose = useProposeSchedule(tournamentId, categoryId);
  const confirm = useConfirmScheduledMatch(tournamentId, categoryId);
  const pick = usePickScheduledMatch(tournamentId, categoryId);
  const setDraw = useSetZoneDraw(tournamentId, categoryId);
  const [drawZone, setDrawZone] = useState<string | null>(null);
  const [drawOrder, setDrawOrder] = useState<string[]>([]);

  const [zoneCountInput, setZoneCountInput] = useState(tournament.zoneCount ? String(tournament.zoneCount) : "");
  const [zoneFormatInput, setZoneFormatInput] = useState<TournamentZoneFormat>(tournament.zoneFormat ?? "round_robin");
  const [durationInput, setDurationInput] = useState(String(tournament.matchDurationMinutes ?? 90));
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [proposal, setProposal] = useState<ProposalSummary | null>(null);
  const [scores, setScores] = useState<Record<string, { setsA: string; setsB: string; gamesA: string; gamesB: string }>>({});
  const [picking, setPicking] = useState<{ kind: ScheduleKind; matchId: string } | null>(null);
  const [pickForm, setPickForm] = useState({ date: tournament.startDate.slice(0, 10), startTime: "18:00", court: "" });

  const data: ZonePhase | undefined = zonesQuery.data;
  const zones = data?.zones ?? [];
  const nameOf = new Map(zones.flatMap((zone) => zone.standings.map((row) => [row.teamId, row.teamName] as const)));
  const teamName = (id: string | null) => (id ? nameOf.get(id) ?? "Por definir" : "Por definir");
  const allZonesComplete = zones.length > 0 && zones.every((zone) => zone.complete);
  const playoffExists = (data?.playoff.length ?? 0) > 0;
  const courtNameOf = (id: string | null) => courts.find((court) => court._id === id)?.name ?? "Cancha";

  const reportError = (error: unknown, fallback: string) =>
    setFeedback({ tone: "danger", text: getErrorMessage(error, fallback) });

  const saveFormat = () => {
    const zoneCount = zoneCountInput.trim() === "" ? null : Number(zoneCountInput);
    const duration = Number(durationInput);
    updateTournament.mutate(
      { id: tournamentId, data: { zoneCount, zoneFormat: zoneFormatInput, matchDurationMinutes: duration } },
      {
        onSuccess: () => setFeedback({ tone: "success", text: "Formato guardado." }),
        onError: (error) => reportError(error, "No pudimos guardar el formato."),
      },
    );
  };

  const saveResult = (match: ZoneMatchRow) => {
    const draft = scores[match._id] ?? { setsA: "", setsB: "", gamesA: "", gamesB: "" };
    const gamesProvided = draft.gamesA.trim() !== "" || draft.gamesB.trim() !== "";
    recordResult.mutate(
      {
        matchId: match._id,
        setsA: Number(draft.setsA),
        setsB: Number(draft.setsB),
        gamesA: gamesProvided ? Number(draft.gamesA) : null,
        gamesB: gamesProvided ? Number(draft.gamesB) : null,
      },
      {
        onSuccess: () => setFeedback({ tone: "success", text: "Resultado guardado." }),
        onError: (error) => reportError(error, "No pudimos guardar el resultado."),
      },
    );
  };

  const runPropose = () =>
    propose.mutate(undefined, {
      onSuccess: (summary) => {
        setProposal(summary);
        setFeedback({ tone: "success", text: `${summary.proposed} horarios propuestos, ${summary.pending.length} pendientes.` });
      },
      onError: (error) => reportError(error, "No pudimos proponer horarios."),
    });

  const submitPick = (kind: ScheduleKind, matchId: string) => {
    pick.mutate(
      { kind, matchId, ...pickForm },
      {
        onSuccess: (response) => {
          setPicking(null);
          setFeedback({
            tone: "success",
            text: response.warning ? `Horario guardado. ${response.warning}` : "Horario confirmado.",
          });
        },
        onError: (error) => reportError(error, "No pudimos guardar el horario."),
      },
    );
  };

  const renderScheduleRow = (
    kind: ScheduleKind,
    row: { _id: string; teamA: string; teamB: string; scheduleStatus: string; date: string | null; startTime: string | null; court: string | null },
    label: string,
  ) => (
    <li key={row._id} className="rounded-xl bg-surface-container p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">
          {label}: {teamName(row.teamA)} vs {teamName(row.teamB)}
        </p>
        <span className="text-xs text-on-surface-variant">
          {row.scheduleStatus === "confirmed" && `Confirmado · ${dayLabel(row.date)} ${row.startTime} · ${courtNameOf(row.court)}`}
          {row.scheduleStatus === "proposed" && `Propuesto · ${dayLabel(row.date)} ${row.startTime} · ${courtNameOf(row.court)}`}
          {row.scheduleStatus === "pending" && "Pendiente"}
          {row.scheduleStatus === "unscheduled" && "Sin horario"}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {row.scheduleStatus === "proposed" && (
          <Button size="sm" color="primary" onPress={() => confirm.mutate({ kind, matchId: row._id }, {
            onSuccess: () => setFeedback({ tone: "success", text: "Horario confirmado." }),
            onError: (error) => reportError(error, "No pudimos confirmar el horario."),
          })}>
            Confirmar
          </Button>
        )}
        <Button size="sm" variant="flat" onPress={() => setPicking(picking?.matchId === row._id ? null : { kind, matchId: row._id })}>
          Elegir horario
        </Button>
      </div>
      {picking?.matchId === row._id && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input aria-label="Día" type="date" value={pickForm.date} onValueChange={(date) => setPickForm({ ...pickForm, date })} />
          <Input aria-label="Hora de inicio" type="time" value={pickForm.startTime} onValueChange={(startTime) => setPickForm({ ...pickForm, startTime })} />
          <select
            aria-label="Cancha"
            value={pickForm.court}
            onChange={(event) => setPickForm({ ...pickForm, court: event.target.value })}
            className="rounded-lg bg-surface px-3 py-2 text-sm"
          >
            <option value="">Elegí cancha</option>
            {courts.filter((court) => tournament.courts.includes(court._id)).map((court) => (
              <option key={court._id} value={court._id}>{court.name}</option>
            ))}
          </select>
          <div className="sm:col-span-3">
            <Button size="sm" color="primary" isDisabled={!pickForm.court} onPress={() => submitPick(kind, row._id)}>
              Guardar horario
            </Button>
          </div>
        </div>
      )}
    </li>
  );

  return (
    <section className="space-y-5 rounded-2xl bg-surface-container p-4">
      <header>
        <h3 className="text-lg font-black">Zonas, llave y programación</h3>
        <p className="text-xs text-on-surface-variant">
          El sistema propone día, hora y cancha según la disponibilidad de cada pareja. Vos confirmás cada horario.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Select
          aria-label="Formato de zonas"
          label="Formato de zonas"
          selectedKeys={[zoneFormatInput]}
          onSelectionChange={(keys) => {
            const [key] = Array.from(keys);
            if (key) setZoneFormatInput(String(key) as TournamentZoneFormat);
          }}
          variant="bordered"
          classNames={fieldSelectClassNames.lg}
          description={zoneFormatInput === "rounds" ? "Zonas de 4: dos rondas y cruces, luego octavos" : "Zonas de 3: todos contra todos, luego cuartos"}
        >
          <SelectItem key="round_robin">Todos contra todos (zonas de 3)</SelectItem>
          <SelectItem key="rounds">Rondas cruzadas (zonas de 4)</SelectItem>
        </Select>
        <Input
          label="Cantidad de zonas"
          type="number"
          min={1}
          max={26}
          value={zoneCountInput}
          onValueChange={setZoneCountInput}
          description="Vacío = sin fase de zonas"
        />
        <Input
          label="Duración del partido (min)"
          type="number"
          min={30}
          max={240}
          value={durationInput}
          onValueChange={setDurationInput}
        />
        <div className="flex items-end">
          <Button color="primary" variant="flat" onPress={saveFormat} isLoading={updateTournament.isPending}>
            Guardar formato
          </Button>
        </div>
      </div>

      {feedback && <p role="status" className={`text-sm font-semibold ${feedbackClass(feedback.tone)}`}>{feedback.text}</p>}

      {zonesQuery.isLoading && <p className="text-sm text-on-surface-variant">Cargando zonas…</p>}

      {!zonesQuery.isLoading && zones.length === 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-on-surface-variant">Todavía no hay zonas armadas para esta categoría.</p>
          <Button color="primary" onPress={() => generateZones.mutate(undefined, {
            onSuccess: () => setFeedback({ tone: "success", text: "Zonas armadas." }),
            onError: (error) => reportError(error, "No pudimos armar las zonas."),
          })} isDisabled={!tournament.zoneCount}>
            Armar zonas
          </Button>
        </div>
      )}

      {zones.map((zone) => (
        <div key={zone.name} className="space-y-3">
          <h4 className="font-bold">Zona {zone.name}{zone.complete ? "" : " · en juego"}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-on-surface-variant">
                <tr><th className="py-1 pr-2">Pos.</th><th className="py-1 pr-2">Pareja</th><th className="py-1 pr-2">PG</th><th className="py-1 pr-2">PP</th><th className="py-1 pr-2">Sets</th><th className="py-1">Empate</th></tr>
              </thead>
              <tbody>
                {zone.standings.map((row) => (
                  <tr key={row.teamId} className="border-t border-black/5 dark:border-white/5">
                    <td className="py-1.5 pr-2">{row.position}</td>
                    <td className="py-1.5 pr-2">{row.teamName}</td>
                    <td className="py-1.5 pr-2">{row.wins}</td>
                    <td className="py-1.5 pr-2">{row.losses}</td>
                    <td className="py-1.5 pr-2">{row.setDiff > 0 ? `+${row.setDiff}` : row.setDiff}</td>
                    <td className="py-1.5">{row.needsDraw ? "Sorteo manual" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {zone.standings.some((row) => row.needsDraw) && (
            <div className="rounded-xl bg-warning/10 p-3 text-sm">
              <p className="font-semibold">Empate sin resolver: definí el orden del sorteo.</p>
              {drawZone !== zone.name ? (
                <Button size="sm" variant="flat" className="mt-2" onPress={() => {
                  setDrawZone(zone.name);
                  setDrawOrder(zone.standings.filter((row) => row.needsDraw).map((row) => row.teamId));
                }}>
                  Definir sorteo
                </Button>
              ) : (
                <div className="mt-2 space-y-2">
                  <ol className="space-y-1">
                    {drawOrder.map((teamId, index) => (
                      <li key={teamId} className="flex items-center justify-between gap-2">
                        <span>{index + 1}. {teamName(teamId)}</span>
                        <span className="flex gap-1">
                          <Button size="sm" variant="flat" isDisabled={index === 0} aria-label={`Subir ${teamName(teamId)}`} onPress={() => {
                            const next = [...drawOrder];
                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                            setDrawOrder(next);
                          }}>Subir</Button>
                          <Button size="sm" variant="flat" isDisabled={index === drawOrder.length - 1} aria-label={`Bajar ${teamName(teamId)}`} onPress={() => {
                            const next = [...drawOrder];
                            [next[index + 1], next[index]] = [next[index], next[index + 1]];
                            setDrawOrder(next);
                          }}>Bajar</Button>
                        </span>
                      </li>
                    ))}
                  </ol>
                  <Button size="sm" color="primary" isLoading={setDraw.isPending} onPress={() => setDraw.mutate({ zone: zone.name, order: drawOrder }, {
                    onSuccess: () => {
                      setDrawZone(null);
                      setFeedback({ tone: "success", text: `Sorteo de la zona ${zone.name} registrado.` });
                    },
                    onError: (error) => reportError(error, "No pudimos registrar el sorteo."),
                  })}>
                    Guardar sorteo
                  </Button>
                </div>
              )}
            </div>
          )}

          <ul className="space-y-2">
            {data?.matches.filter((match) => match.zone === zone.name).map((match) => {
              const draft = scores[match._id] ?? { setsA: "", setsB: "", gamesA: "", gamesB: "" };
              return (
                <li key={match._id} className="rounded-xl bg-surface p-3 text-sm">
                  <p className="font-semibold">{teamName(match.teamA)} vs {teamName(match.teamB)}</p>
                  {match.status === "played" ? (
                    <p className="text-xs text-on-surface-variant">Resultado: {match.setsA} - {match.setsB} sets</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <Input aria-label="Sets de la pareja A" type="number" min={0} max={9} value={draft.setsA} onValueChange={(value) => setScores({ ...scores, [match._id]: { ...draft, setsA: value } })} />
                      <Input aria-label="Sets de la pareja B" type="number" min={0} max={9} value={draft.setsB} onValueChange={(value) => setScores({ ...scores, [match._id]: { ...draft, setsB: value } })} />
                      <Input aria-label="Juegos de la pareja A (opcional)" type="number" min={0} value={draft.gamesA} onValueChange={(value) => setScores({ ...scores, [match._id]: { ...draft, gamesA: value } })} placeholder="Juegos A" />
                      <Input aria-label="Juegos de la pareja B (opcional)" type="number" min={0} value={draft.gamesB} onValueChange={(value) => setScores({ ...scores, [match._id]: { ...draft, gamesB: value } })} placeholder="Juegos B" />
                      <Button color="primary" variant="flat" onPress={() => saveResult(match)} isDisabled={draft.setsA === "" || draft.setsB === ""}>
                        Guardar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {zones.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            color="primary"
            variant="flat"
            isDisabled={!allZonesComplete || playoffExists}
            onPress={() => generatePlayoff.mutate(undefined, {
              onSuccess: () => setFeedback({ tone: "success", text: "Llave armada con los clasificados." }),
              onError: (error) => reportError(error, "No pudimos armar la llave."),
            })}
          >
            {playoffExists ? "Llave armada" : "Armar llave con los clasificados"}
          </Button>
          <Button color="primary" onPress={runPropose} isLoading={propose.isPending}>
            Proponer horarios
          </Button>
        </div>
      )}

      {proposal && proposal.pending.length > 0 && (
        <div className="rounded-xl bg-warning/10 p-3 text-sm">
          <p className="font-semibold">Partidos pendientes: elegí un horario a mano.</p>
          <p className="text-xs text-on-surface-variant">
            Motivo: {proposal.pending.map((item) => (item.reason === "no_court" ? "sin cancha libre" : "sin horario común")).join(" · ")}
          </p>
        </div>
      )}

      {data && data.matches.some((match) => match.scheduleStatus !== "unscheduled" || match.status === "pending") && (
        <div className="space-y-2">
          <h4 className="font-bold">Partidos de zona</h4>
          <ul className="space-y-2">
            {data.matches.map((match) => renderScheduleRow("zone", match, `Zona ${match.zone}`))}
          </ul>
        </div>
      )}

      {data && data.playoff.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-bold">Llave</h4>
          <ul className="space-y-2">
            {data.playoff.map((match) => renderScheduleRow("playoff", match, `Llave ronda ${match.round}`))}
          </ul>
        </div>
      )}
    </section>
  );
};
