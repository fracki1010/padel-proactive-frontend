import { Button, Input, Select, SelectItem } from "@heroui/react";
import { ChevronDown } from "lucide-react";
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
  useMoveZoneTeam,
  usePickScheduledMatch,
  useProposeSchedule,
  useRecordZoneResult,
  useSetZoneDraw,
  useUpdateTournament,
  useZones,
} from "../hooks/useTournaments";
import { ScheduleCalendar, type CalendarMatch } from "./ScheduleCalendar";
import { CircuitPanel } from "./CircuitPanel";
import { FormatPlanPanel } from "./FormatPlanPanel";
import { ProposalSchedule } from "./ProposalSchedule";
import { FormDrawer } from "./FormDrawer";
import { PlanillaHeader } from "./PlanillaHeader";
import { SetScoreInputs } from "./SetScoreInputs";
import { emptySetRows, toSetPayload, type SetRow } from "../utils/setRows";

interface ZonePhasePanelProps {
  tournament: Tournament;
  categoryId: string;
  courts: { _id: string; name: string }[];
}

type Feedback = { tone: "success" | "danger"; text: string } | null;

const feedbackClass = (tone: "success" | "danger") =>
  tone === "success" ? "text-success" : "text-danger";

// Every calendar day from start to end (inclusive), as YYYY-MM-DD.
const listDays = (start: string, end: string): string[] => {
  const days: string[] = [];
  const last = end.slice(0, 10);
  const cursor = new Date(`${start.slice(0, 10)}T00:00:00Z`);
  while (cursor.toISOString().slice(0, 10) <= last && days.length < 62) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
};

// Admin-side zone format, zone standings, zone results, playoff and the
// automatic schedule proposal. Players never see this panel.
// "3,3,4,4" -> [3, 3, 4, 4]; blank means the server default.
const parseZoneSizes = (raw: string): number[] | undefined => {
  if (raw.trim() === "") return undefined;
  return raw.split(",").map((part) => Number(part.trim()));
};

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
  const [openZone, setOpenZone] = useState<string | null>(null);

  const [zoneCountInput, setZoneCountInput] = useState(tournament.zoneCount ? String(tournament.zoneCount) : "");
  const [zoneSizesInput, setZoneSizesInput] = useState("");
  const [zoneFormatInput, setZoneFormatInput] = useState<TournamentZoneFormat>(tournament.zoneFormat ?? "round_robin");
  const [durationInput, setDurationInput] = useState(String(tournament.matchDurationMinutes ?? 90));
  const [venueInput, setVenueInput] = useState(tournament.venue ?? "");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [proposal, setProposal] = useState<ProposalSummary | null>(null);
  const [scores, setScores] = useState<Record<string, SetRow[]>>({});
  const [picking, setPicking] = useState<{ kind: ScheduleKind; matchId: string } | null>(null);
  const [pickForm, setPickForm] = useState({ date: tournament.startDate.slice(0, 10), startTime: "18:00", court: "" });
  const [moveTeam, setMoveTeam] = useState("");
  const [moveTarget, setMoveTarget] = useState("");
  const moveZone = useMoveZoneTeam(tournamentId, categoryId);

  const data: ZonePhase | undefined = zonesQuery.data;
  const zones = data?.zones ?? [];
  const nameOf = new Map(zones.flatMap((zone) => zone.standings.map((row) => [row.teamId, row.teamName] as const)));
  const teamName = (id: string | null) => (id ? nameOf.get(id) ?? "Por definir" : "Por definir");
  const allZonesComplete = zones.length > 0 && zones.every((zone) => zone.complete);
  const playoffExists = (data?.playoff.length ?? 0) > 0;
  // First zone opens by default; "" means the admin closed every zone.
  const activeZone = openZone ?? zones[0]?.name ?? null;

  const calendarMatches: CalendarMatch[] = [
    ...(data?.matches ?? []).map((match) => ({
      id: match._id,
      kind: "zone" as const,
      label: `Zona ${match.zone}`,
      teams: `${teamName(match.teamA)} vs ${teamName(match.teamB)}`,
      scheduleStatus: match.scheduleStatus,
      played: match.status === "played",
      date: match.date ? match.date.slice(0, 10) : null,
      startTime: match.startTime,
      court: match.court,
    })),
    ...(data?.playoff ?? []).map((match) => ({
      id: match._id,
      kind: "playoff" as const,
      label: `Ronda ${match.round}`,
      teams: `${teamName(match.teamA)} vs ${teamName(match.teamB)}`,
      scheduleStatus: match.scheduleStatus,
      played: match.status === "played",
      date: match.date ? match.date.slice(0, 10) : null,
      startTime: match.startTime,
      court: match.court,
    })),
  ];

  const reportError = (error: unknown, fallback: string) =>
    setFeedback({ tone: "danger", text: getErrorMessage(error, fallback) });

  const saveFormat = () => {
    const zoneCount = zoneCountInput.trim() === "" ? null : Number(zoneCountInput);
    const duration = Number(durationInput);
    updateTournament.mutate(
      { id: tournamentId, data: { zoneCount, zoneFormat: zoneFormatInput, matchDurationMinutes: duration, venue: venueInput } },
      {
        onSuccess: () => setFeedback({ tone: "success", text: "Formato guardado." }),
        onError: (error) => reportError(error, "No pudimos guardar el formato."),
      },
    );
  };

  const saveResult = (match: ZoneMatchRow) => {
    const payload = toSetPayload(scores[match._id] ?? emptySetRows());
    if ("error" in payload) return setFeedback({ tone: "danger", text: payload.error });
    recordResult.mutate(
      { matchId: match._id, sets: payload.sets },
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
        const warning = summary.unverified > 0 ? ` ${summary.unverified} con disponibilidad incompleta: revisalos antes de confirmar.` : "";
        setFeedback({ tone: "success", text: `${summary.proposed} horarios propuestos, ${summary.pending.length} pendientes.${warning}` });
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

  // Zone match row: teams and the result form. Scheduling lives in the calendar.
  const renderResultRow = (match: ZoneMatchRow) => {
    const rows = scores[match._id] ?? emptySetRows();

    return (
      <li key={match._id} className="space-y-3 rounded-xl bg-default-100 p-3 text-sm">
        <p className="text-xs font-bold text-foreground">
          {match.number != null && <span className="mr-1 text-on-surface-variant">#{match.number}</span>}
          {teamName(match.teamA)} vs {teamName(match.teamB)}
        </p>

        {match.status === "played" ? (
          <p className="text-xs text-on-surface-variant">Resultado: {match.setsA} - {match.setsB} sets</p>
        ) : (
          <div className="space-y-2">
            <FormDrawer triggerLabel="Cargar resultado" title={`${teamName(match.teamA)} vs ${teamName(match.teamB)}`}>
              <SetScoreInputs
                rows={rows} onChange={(next) => setScores({ ...scores, [match._id]: next })}
                labelA={teamName(match.teamA)} labelB={teamName(match.teamB)}
              />
              <div className="flex justify-end">
                <Button color="primary" variant="flat" onPress={() => saveResult(match)} isDisabled={rows[0].a === "" && rows[0].b === ""}>
                  Guardar
                </Button>
              </div>
            </FormDrawer>
          </div>
        )}
      </li>
    );
  };

  const saveFormatRow = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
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
      <Input
        label="Sede"
        value={venueInput}
        onValueChange={setVenueInput}
        maxLength={120}
        description="Aparece en el encabezado de la planilla"
      />
      <div className="flex items-end">
        <Button color="primary" variant="flat" onPress={saveFormat} isLoading={updateTournament.isPending}>
          Guardar formato
        </Button>
      </div>
    </div>
  );

  return (
    <section className="space-y-5">
      <PlanillaHeader name={tournament.name} startDate={tournament.startDate} endDate={tournament.endDate} venue={tournament.venue} />
      <div className="flex flex-wrap gap-2">
        <FormDrawer triggerLabel="Formato y sede" title="Formato del torneo">{saveFormatRow}</FormDrawer>
        <FormDrawer triggerLabel="Puntos y semillas" title="Puntos del circuito y semillas">
          <CircuitPanel tournamentId={tournamentId} tournament={tournament} categoryId={categoryId} />
        </FormDrawer>
        <FormDrawer triggerLabel="Formatos recomendados" title="Formato recomendado">
          <FormatPlanPanel tournamentId={tournamentId} categoryId={categoryId} />
        </FormDrawer>
      </div>
      <header>
        <h3 className="text-lg font-black">Zonas, llave y programación</h3>
        <p className="text-xs text-on-surface-variant">
          El sistema propone día, hora y cancha según la disponibilidad de cada pareja. Vos confirmás cada horario.
        </p>
      </header>

      {feedback && <p role="status" className={`text-sm font-semibold ${feedbackClass(feedback.tone)}`}>{feedback.text}</p>}
      {proposal && proposal.schedule.length > 0 && <ProposalSchedule rows={proposal.schedule} />}

      {zonesQuery.isLoading && <p className="text-sm text-on-surface-variant">Cargando zonas…</p>}

      {!zonesQuery.isLoading && zones.length === 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-on-surface-variant">Todavía no hay zonas armadas para esta categoría.</p>
          <FormDrawer triggerLabel="Configurar zonas" title="Armar zonas">
            <Input
              label="Tamaños de zona (opcional)"
              value={zoneSizesInput}
              onValueChange={setZoneSizesInput}
              placeholder="Ej: 3,3,4,4"
              description="Vacío = las últimas zonas llevan una pareja más. Solo formato round-robin."
            />
            <Button color="primary" onPress={() => generateZones.mutate(parseZoneSizes(zoneSizesInput), {
              onSuccess: () => setFeedback({ tone: "success", text: "Zonas armadas." }),
              onError: (error) => reportError(error, "No pudimos armar las zonas."),
            })} isDisabled={!tournament.zoneCount}>
              Armar zonas
            </Button>
          </FormDrawer>
        </div>
      )}

      {zones.length > 0 && (
        <FormDrawer triggerLabel="Mover parejas" title="Mover pareja a otra zona">
          <div className="space-y-2 rounded-xl bg-default-100 p-3">
          <p className="text-sm font-bold">Mover pareja a otra zona</p>
          <p className="text-xs text-on-surface-variant">
            Solo si las dos zonas no tienen partidos jugados ni programados, y antes de armar la llave.
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Select
              aria-label="Pareja a mover"
              label="Pareja"
              selectedKeys={moveTeam ? [moveTeam] : []}
              onSelectionChange={(keys) => {
                const [key] = Array.from(keys);
                setMoveTeam(key ? String(key) : "");
              }}
            >
              {zones.flatMap((zone) =>
                zone.standings.map((row) => (
                  <SelectItem key={row.teamId}>{`${row.teamName} (zona ${zone.name})`}</SelectItem>
                )),
              )}
            </Select>
            <Select
              aria-label="Zona de destino"
              label="Zona destino"
              selectedKeys={moveTarget ? [moveTarget] : []}
              onSelectionChange={(keys) => {
                const [key] = Array.from(keys);
                setMoveTarget(key ? String(key) : "");
              }}
            >
              {zones.map((zone) => (
                <SelectItem key={zone.name}>{`Zona ${zone.name}`}</SelectItem>
              ))}
            </Select>
            <Button
              color="primary"
              variant="flat"
              isDisabled={!moveTeam || !moveTarget}
              isLoading={moveZone.isPending}
              onPress={() => moveZone.mutate({ teamId: moveTeam, toZone: moveTarget }, {
                onSuccess: () => {
                  setFeedback({ tone: "success", text: "Pareja movida." });
                  setMoveTeam("");
                  setMoveTarget("");
                },
                onError: (error) => reportError(error, "No pudimos mover la pareja."),
              })}
            >
              Mover
            </Button>
          </div>
          </div>
        </FormDrawer>
      )}
      {zones.length > 0 && (
        <ScheduleCalendar
          days={listDays(tournament.startDate, tournament.endDate)}
          courts={courts.filter((court) => tournament.courts.includes(court._id))}
          matches={calendarMatches}
          picking={picking}
          pickForm={pickForm}
          isPicking={pick.isPending}
          isProposing={propose.isPending}
          onStartPick={(kind, matchId) => setPicking(picking?.matchId === matchId ? null : { kind, matchId })}
          onPickFormChange={setPickForm}
          onSubmitPick={submitPick}
          onConfirm={(kind, matchId) => confirm.mutate({ kind, matchId }, {
            onSuccess: () => setFeedback({ tone: "success", text: "Horario confirmado." }),
            onError: (error) => reportError(error, "No pudimos confirmar el horario."),
          })}
          onPropose={runPropose}
        />
      )}

      {proposal && proposal.unverified > 0 && (
        <div className="rounded-xl bg-warning/10 p-3 text-sm">
          <p className="font-semibold">Horarios propuestos con disponibilidad incompleta.</p>
          <p className="text-xs text-on-surface-variant">
            {proposal.unverified} partidos tienen una pareja que no cargó todos sus horarios. Confirmalos solo si esa pareja puede jugar.
          </p>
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

      {zones.map((zone) => {
        const isOpen = activeZone === zone.name;
        return (
        <article key={zone.name} className="overflow-hidden rounded-2xl bg-surface-container-low shadow-sm">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setOpenZone(isOpen ? "" : zone.name)}
            className="flex min-h-[56px] w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-default-100"
          >
            <span className="flex items-center gap-2.5">
              <span className="text-base font-black tracking-tight text-foreground">Zona {zone.name}</span>
              <span className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-bold ${zone.complete ? "bg-emerald-500/15 text-emerald-700" : "bg-primary/10 text-primary"}`}>
                {zone.complete ? "Completa" : "En juego"}
              </span>
            </span>
            <ChevronDown size={18} aria-hidden="true" className={`text-on-surface-variant transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
          {isOpen && (
        <div className="space-y-5 px-4 pb-4">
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

          <div className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">Resultados</h3>
            <ul className="space-y-2.5">
              {data?.matches.filter((match) => match.zone === zone.name).map((match) => renderResultRow(match))}
            </ul>
          </div>
        </div>
          )}
        </article>
        );
      })}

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
        </div>
      )}

      {data && data.playoff.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">Llave</h3>
          <ul className="space-y-2.5">
            {data.playoff.map((match) => (
              <li key={match._id} className="space-y-1 rounded-xl bg-default-100 p-3 text-sm">
                <p className="text-xs font-bold text-primary dark:text-primary-400">Ronda {match.round}</p>
                <p className="text-xs font-bold text-foreground">{teamName(match.teamA)} vs {teamName(match.teamB)}</p>
                <p className="text-xs text-on-surface-variant">{match.status === "played" ? "Jugado" : "Pendiente"}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
