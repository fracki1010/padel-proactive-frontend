import { Button, Input } from "@heroui/react";
import { CalendarDays } from "lucide-react";
import { Fragment, useState } from "react";

import type { ScheduleKind } from "../../../services/tournamentService";

export interface CalendarCourt {
  _id: string;
  name: string;
}

export interface CalendarMatch {
  id: string;
  kind: ScheduleKind;
  label: string;
  teams: string;
  scheduleStatus: "unscheduled" | "proposed" | "confirmed" | "pending";
  played: boolean;
  date: string | null;
  startTime: string | null;
  court: string | null;
}

export interface PickForm {
  date: string;
  startTime: string;
  court: string;
}

interface ScheduleCalendarProps {
  days: string[];
  courts: CalendarCourt[];
  matches: CalendarMatch[];
  picking: { kind: ScheduleKind; matchId: string } | null;
  pickForm: PickForm;
  isPicking: boolean;
  isProposing: boolean;
  onStartPick: (kind: ScheduleKind, matchId: string) => void;
  onPickFormChange: (next: PickForm) => void;
  onSubmitPick: (kind: ScheduleKind, matchId: string) => void;
  onConfirm: (kind: ScheduleKind, matchId: string) => void;
  onPropose: () => void;
}

const formatDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("es-AR", {
    timeZone: "UTC",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });

const blockClass = (match: CalendarMatch) => {
  if (match.played) return "bg-primary text-white";
  if (match.scheduleStatus === "confirmed") return "bg-emerald-500 text-white";
  return "bg-amber-400 text-foreground";
};

const LEGEND = [
  { label: "Confirmado", dotClass: "bg-emerald-500" },
  { label: "Propuesto", dotClass: "bg-amber-400" },
  { label: "Jugado", dotClass: "bg-primary" },
];

// Visual schedule: day and court filters, an hour-by-court grid, and the
// matches that still need a confirmation or a time.
export const ScheduleCalendar = ({
  days,
  courts,
  matches,
  picking,
  pickForm,
  isPicking,
  isProposing,
  onStartPick,
  onPickFormChange,
  onSubmitPick,
  onConfirm,
  onPropose,
}: ScheduleCalendarProps) => {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [courtFilter, setCourtFilter] = useState("all");

  const day = selectedDay ?? days[0] ?? null;
  const dayMatches = matches.filter((match) => match.date === day && match.startTime && match.court);
  const slots = [...new Set(dayMatches.map((match) => match.startTime as string))].sort();
  const visibleCourts = courtFilter === "all" ? courts : courts.filter((court) => court._id === courtFilter);
  const toConfirm = matches.filter((match) => match.scheduleStatus === "proposed");
  const unscheduled = matches.filter((match) => match.scheduleStatus === "unscheduled" || match.scheduleStatus === "pending");

  const renderPicker = (match: CalendarMatch) =>
    picking?.matchId === match.id && (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Input aria-label="Día" type="date" value={pickForm.date} onValueChange={(date) => onPickFormChange({ ...pickForm, date })} />
        <Input aria-label="Hora de inicio" type="time" value={pickForm.startTime} onValueChange={(startTime) => onPickFormChange({ ...pickForm, startTime })} />
        <select
          aria-label="Cancha"
          value={pickForm.court}
          onChange={(event) => onPickFormChange({ ...pickForm, court: event.target.value })}
          className="rounded-lg bg-default-100 px-3 py-2 text-sm text-foreground"
        >
          <option value="">Elegí cancha</option>
          {courts.map((court) => (
            <option key={court._id} value={court._id}>{court.name}</option>
          ))}
        </select>
        <div className="sm:col-span-3">
          <Button size="sm" color="primary" isLoading={isPicking} isDisabled={!pickForm.court} onPress={() => onSubmitPick(match.kind, match.id)}>
            Guardar horario
          </Button>
        </div>
      </div>
    );

  const renderItem = (match: CalendarMatch) => (
    <li key={match.id} className="space-y-3 rounded-xl bg-default-100 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-400">{match.label}</p>
          <p className="text-sm font-semibold text-foreground">{match.teams}</p>
          {match.date && match.startTime && (
            <p className="text-xs text-on-surface-variant">{formatDay(match.date)} · {match.startTime}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          {match.scheduleStatus === "proposed" && (
            <Button size="sm" color="primary" onPress={() => onConfirm(match.kind, match.id)}>
              Confirmar
            </Button>
          )}
          <Button size="sm" variant="flat" className="text-primary dark:text-primary-400" onPress={() => onStartPick(match.kind, match.id)}>
            Elegir horario
          </Button>
        </div>
      </div>
      {renderPicker(match)}
    </li>
  );

  return (
    <section className="space-y-4 rounded-2xl bg-surface-container-low p-4 shadow-sm">
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Día">
        {days.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={item === day}
            onClick={() => setSelectedDay(item)}
            className={`min-h-[40px] shrink-0 rounded-xl px-3 text-xs font-bold transition-colors ${
              item === day ? "bg-primary text-white" : "bg-default-100 text-foreground hover:bg-default-200"
            }`}
          >
            {formatDay(item)}
          </button>
        ))}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Cancha">
        {[{ _id: "all", name: "Todas" }, ...courts].map((court) => (
          <button
            key={court._id}
            type="button"
            aria-pressed={court._id === courtFilter}
            onClick={() => setCourtFilter(court._id)}
            className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-semibold transition-colors ${
              court._id === courtFilter ? "bg-foreground text-background" : "bg-default-100 text-foreground hover:bg-default-200"
            }`}
          >
            {court.name}
          </button>
        ))}
      </div>

      {slots.length === 0 ? (
        <p className="rounded-xl bg-default-100 p-4 text-center text-sm text-on-surface-variant">
          Sin partidos programados para este día.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <div
            className="grid min-w-[360px] gap-1.5"
            style={{ gridTemplateColumns: `52px repeat(${visibleCourts.length}, minmax(96px, 1fr))` }}
          >
            <div />
            {visibleCourts.map((court) => (
              <div key={court._id} className="truncate px-1 text-center text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                {court.name}
              </div>
            ))}
            {slots.map((slot) => (
              <Fragment key={slot}>
                <div className="pt-2 text-xs font-bold text-on-surface-variant">{slot}</div>
                {visibleCourts.map((court) => {
                  const match = dayMatches.find((item) => item.startTime === slot && item.court === court._id);
                  return (
                    <div key={court._id} className="min-h-[64px]">
                      {match && (
                        <div className={`h-full rounded-lg p-2 text-[11px] leading-tight shadow-sm ${blockClass(match)}`}>
                          <p className="font-bold">{match.label}</p>
                          <p className="line-clamp-2 opacity-90">{match.teams}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-xs text-on-surface-variant">
        {LEGEND.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${item.dotClass}`} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>

      {toConfirm.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">Por confirmar</h4>
          <ul className="space-y-2.5">{toConfirm.map(renderItem)}</ul>
        </div>
      )}

      {unscheduled.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">Partidos sin horario</h4>
            <span className="rounded-md bg-default-200 px-2 py-0.5 text-xs font-bold text-foreground">{unscheduled.length}</span>
          </div>
          <ul className="space-y-2.5">{unscheduled.map(renderItem)}</ul>
        </div>
      )}

      <Button
        fullWidth
        color="primary"
        onPress={onPropose}
        isLoading={isProposing}
        startContent={<CalendarDays size={20} aria-hidden="true" />}
        className="min-h-[48px] font-bold shadow-sm"
      >
        Proponer horarios
      </Button>
    </section>
  );
};
