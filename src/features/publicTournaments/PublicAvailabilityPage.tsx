import { Spinner } from "@heroui/react";
import axios from "axios";
import { ArrowLeft, Check, Plus, Trash2 } from "lucide-react";
import { useState, type FocusEvent } from "react";
import { Link, useParams } from "react-router-dom";

import { useClientAuth } from "../../context/ClientAuthContext";
import {
  useMyPairs,
  usePublicTournament,
  useSaveAvailability,
  type AvailabilityRange,
  type MyPair,
} from "./api";

const CLOCK = /^\d{2}:\d{2}$/;

const formatDay = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
};

const rangeProblem = (range: AvailabilityRange, minDate: string, maxDate: string): string | null => {
  if (!range.date || range.date < minDate || range.date > maxDate) return "El día debe caer dentro del torneo.";
  if (!CLOCK.test(range.start) || !CLOCK.test(range.end)) return "Completá las dos horas.";
  if (range.start >= range.end) return "La hora de inicio debe ser anterior a la de fin.";
  return null;
};

// The iOS keyboard covers the lower half of the screen; centering the focused field keeps it visible.
const revealOnFocus = (event: FocusEvent<HTMLInputElement>) => {
  event.currentTarget.scrollIntoView({ block: "center" });
};

const PairEditor = ({
  pair,
  slug,
  tournamentId,
  minDate,
  maxDate,
}: {
  pair: MyPair;
  slug: string;
  tournamentId: string;
  minDate: string;
  maxDate: string;
}) => {
  const [ranges, setRanges] = useState<AvailabilityRange[]>(pair.ranges);
  const [saved, setSaved] = useState(false);
  const save = useSaveAvailability(slug, tournamentId);

  const problems = ranges.map((range) => rangeProblem(range, minDate, maxDate));
  const hasProblem = problems.some(Boolean);

  const update = (index: number, patch: Partial<AvailabilityRange>) => {
    setSaved(false);
    setRanges((current) => current.map((range, position) => (position === index ? { ...range, ...patch } : range)));
  };

  const remove = (index: number) => {
    setSaved(false);
    setRanges((current) => current.filter((_, position) => position !== index));
  };

  const add = () => {
    setSaved(false);
    setRanges((current) => [...current, { date: minDate, start: "18:00", end: "22:00" }]);
  };

  const submit = () => {
    setSaved(false);
    save.mutate({ teamId: pair.teamId, ranges }, { onSuccess: () => setSaved(true) });
  };

  const serverError = save.isError
    ? axios.isAxiosError(save.error) && save.error.response?.data?.error
      ? String(save.error.response.data.error)
      : "No pudimos guardar los horarios. Probá de nuevo."
    : null;

  return (
    <section className="rounded-2xl bg-surface-container p-4">
      <header className="mb-3">
        <h2 className="text-lg font-black">{pair.name}</h2>
        {pair.category && <p className="text-xs text-on-surface-variant">{pair.category}</p>}
      </header>

      {ranges.length === 0 && (
        <p className="mb-3 text-sm text-on-surface-variant">
          Todavía no cargaste horarios. Agregá los días y horas en los que pueden jugar.
        </p>
      )}

      <ul className="space-y-3">
        {ranges.map((range, index) => (
          <li key={index} className="rounded-xl bg-surface p-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="col-span-2 flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
                <span>Día</span>
                <input
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={range.date}
                  onChange={(event) => update(index, { date: event.target.value })}
                  onFocus={revealOnFocus}
                  className="rounded-lg bg-surface-container px-2 py-2 text-base text-foreground"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
                <span>Desde</span>
                <input
                  type="time"
                  value={range.start}
                  onChange={(event) => update(index, { start: event.target.value })}
                  onFocus={revealOnFocus}
                  className="rounded-lg bg-surface-container px-2 py-2 text-base text-foreground"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-on-surface-variant">
                <span>Hasta</span>
                <input
                  type="time"
                  value={range.end}
                  onChange={(event) => update(index, { end: event.target.value })}
                  onFocus={revealOnFocus}
                  className="rounded-lg bg-surface-container px-2 py-2 text-base text-foreground"
                />
              </label>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-xs text-danger" role={problems[index] ? "alert" : undefined}>
                {problems[index] ?? ""}
              </p>
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Quitar franja del ${formatDay(range.date)}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-on-surface-variant hover:bg-surface-container"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-outline-variant py-2.5 text-sm font-semibold"
        >
          <Plus size={16} aria-hidden="true" /> Agregar franja
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={hasProblem || save.isPending}
          className="rounded-xl bg-primary py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          {save.isPending ? "Guardando…" : "Guardar horarios"}
        </button>
        {saved && (
          <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-success">
            <Check size={16} aria-hidden="true" /> Horarios guardados
          </p>
        )}
        {serverError && <p role="alert" className="text-sm text-danger">{serverError}</p>}
      </div>
    </section>
  );
};

export const PublicAvailabilityPage = () => {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const { isClientAuthenticated } = useClientAuth();
  const tournament = usePublicTournament(slug, id);
  const pairs = useMyPairs(slug, id, isClientAuthenticated);

  const minDate = tournament.data?.tournament.startDate.slice(0, 10) ?? "";
  const maxDate = tournament.data?.tournament.endDate.slice(0, 10) ?? "";

  return (
    <div className="min-h-[100dvh] bg-background text-foreground font-sans">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col px-4 pb-10 pt-5">
        <Link
          to={`/reservar/${slug}/torneos/${id}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Volver al torneo
        </Link>

        <header className="mb-5">
          <h1 className="text-3xl font-black tracking-tight">Mis horarios</h1>
          <p className="mt-1.5 text-sm text-on-surface-variant">
            Marcá los días y horas en los que tu pareja puede jugar. El club arma los partidos con esos horarios.
          </p>
        </header>

        {!isClientAuthenticated && (
          <div className="rounded-2xl border border-dashed border-outline-variant p-6 text-center">
            <p className="font-bold">Iniciá sesión en el club</p>
            <p className="mt-1 text-sm text-on-surface-variant">
              Para cargar los horarios de tu pareja necesitás tu cuenta de cliente.
            </p>
            <Link to={`/reservar/${slug}`} className="mt-3 inline-block text-sm font-semibold text-primary">
              Ir a reservas del club
            </Link>
          </div>
        )}

        {isClientAuthenticated && pairs.isLoading && (
          <div className="flex justify-center py-16">
            <Spinner color="primary" />
          </div>
        )}

        {isClientAuthenticated && pairs.isError && (
          <p className="rounded-2xl bg-danger/10 p-4 text-sm text-danger">
            No encontramos tus parejas en este torneo. Si creés que es un error, avisá al club.
          </p>
        )}

        {isClientAuthenticated && pairs.data && pairs.data.pairs.length === 0 && (
          <div className="rounded-2xl border border-dashed border-outline-variant p-6 text-center">
            <p className="font-bold">No estás inscripto como pareja</p>
            <p className="mt-1 text-sm text-on-surface-variant">
              Esta cuenta no aparece en ninguna pareja del torneo.
            </p>
          </div>
        )}

        {isClientAuthenticated && pairs.data && minDate && (
          <div className="space-y-4">
            {pairs.data.pairs.map((pair) => (
              <PairEditor
                key={pair.teamId}
                pair={pair}
                slug={slug ?? ""}
                tournamentId={id ?? ""}
                minDate={minDate}
                maxDate={maxDate}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
