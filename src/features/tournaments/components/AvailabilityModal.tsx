import { addToast, Button, Checkbox, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Spinner } from "@heroui/react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { getErrorMessage } from "../../../services/apiError";
import type {
  TeamAvailabilityDay, TeamAvailabilityRange, TeamAvailabilityWindow, TournamentTeam,
} from "../../../services/tournamentService";
import { useSaveTeamAvailability, useTeamAvailability } from "../hooks/useTournaments";

type AvailabilityModalProps = {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  categoryId: string;
  team: TournamentTeam;
  startDate: string;
  endDate: string;
};

type Slot = 1 | 2;
type WindowsByDate = Record<string, TeamAvailabilityWindow[]>;

const DAY_END = "24:00";
const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};
const toClock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Every date of the tournament, inclusive, YYYY-MM-DD.
const tournamentDates = (start: string, end: string): string[] => {
  const dates: string[] = [];
  const cursor = new Date(`${start.slice(0, 10)}T12:00:00`);
  const last = end.slice(0, 10);
  while (cursor.toISOString().slice(0, 10) <= last && dates.length < 62) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
};

// The server stores blocked ranges; the admin edits playable windows, the complement within the day.
const windowsFromBlocks = (dates: string[], blocks: TeamAvailabilityRange[]): WindowsByDate => {
  const result: WindowsByDate = {};
  for (const date of dates) {
    const dayBlocks = blocks
      .filter((block) => block.date === date)
      .map((block) => [toMinutes(block.start), toMinutes(block.end)] as const)
      .sort((x, y) => x[0] - y[0]);
    const windows: TeamAvailabilityWindow[] = [];
    let cursor = 0;
    for (const [start, end] of dayBlocks) {
      if (start > cursor) windows.push({ start: toClock(cursor), end: toClock(start) });
      cursor = Math.max(cursor, end);
    }
    if (cursor < 24 * 60) windows.push({ start: toClock(cursor), end: DAY_END });
    result[date] = windows;
  }
  return result;
};

const shortDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("es-AR", { weekday: "short", day: "2-digit", month: "2-digit" });

const windowsSummary = (windows: TeamAvailabilityWindow[]) => {
  if (windows.length === 0) return "No puede";
  if (windows.length === 1 && windows[0].start === "00:00" && windows[0].end === DAY_END) return "Todo el día";
  return windows.map((window) => `${window.start}–${window.end}`).join(", ");
};

const PlayerDays = ({
  label, dates, windows, onChange, onSave, isSaving,
}: {
  label: string;
  dates: string[];
  windows: WindowsByDate;
  onChange: (next: WindowsByDate) => void;
  onSave: () => void;
  isSaving: boolean;
}) => {
  const [picked, setPicked] = useState<string[]>(dates);
  const [from, setFrom] = useState("18:00");
  const [to, setTo] = useState("22:00");
  const [detailOpen, setDetailOpen] = useState(false);

  const isPicked = (date: string) => picked.includes(date);
  const applyToPicked = (available: TeamAvailabilityWindow[]) =>
    onChange({ ...windows, ...Object.fromEntries(picked.map((date) => [date, available])) });
  const setDay = (date: string, next: TeamAvailabilityWindow[]) => onChange({ ...windows, [date]: next });
  const updateWindow = (date: string, index: number, field: keyof TeamAvailabilityWindow, value: string) =>
    setDay(date, (windows[date] ?? []).map((window, i) => (i === index ? { ...window, [field]: value } : window)));

  return (
    <section className="space-y-3 rounded-lg bg-surface-container p-3">
      <p className="font-bold text-foreground">{label}</p>

      <div className="flex flex-wrap gap-1.5">
        {dates.map((date) => (
          <span key={date} className="rounded-md bg-surface-container-high px-2 py-1 text-xs text-foreground">
            <span className="font-semibold capitalize">{shortDate(date)}</span> {windowsSummary(windows[date] ?? [])}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Checkbox size="sm" isSelected={picked.length === dates.length} onValueChange={(on) => setPicked(on ? dates : [])}>
          Todos
        </Checkbox>
        {dates.map((date) => (
          <Checkbox
            key={date} size="sm" isSelected={isPicked(date)}
            onValueChange={(on) => setPicked(dates.filter((d) => (d === date ? on : isPicked(d))))}
          >
            <span className="capitalize">{shortDate(date)}</span>
          </Checkbox>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <Input aria-label="Desde" label="Desde" type="time" size="sm" variant="bordered" value={from} onValueChange={setFrom} className="w-32" />
        <Input aria-label="Hasta" label="Hasta" type="time" size="sm" variant="bordered" value={to} onValueChange={setTo} className="w-32" />
        <Button size="sm" color="primary" className="font-bold" isDisabled={picked.length === 0 || from >= to}
          onPress={() => applyToPicked([{ start: from, end: to }])}>
          Aplicar a marcados
        </Button>
        <Button size="sm" variant="flat" isDisabled={picked.length === 0} onPress={() => applyToPicked([])}>
          No puede
        </Button>
      </div>

      <Button size="sm" variant="light" className="font-bold" endContent={detailOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        onPress={() => setDetailOpen((open) => !open)}>
        Especificar por día
      </Button>
      {detailOpen && (
        <div className="space-y-2 border-t border-outline-variant pt-3">
          {dates.map((date) => {
            const dayWindows = windows[date] ?? [];
            return (
              <div key={date} className="flex flex-wrap items-center gap-2">
                <span className="w-24 text-sm capitalize text-foreground">{shortDate(date)}</span>
                {dayWindows.length === 0 && <span className="text-xs text-on-surface-variant">No puede</span>}
                {dayWindows.map((window, index) => (
                  <div key={index} className="flex items-center gap-1">
                    <Input aria-label="Desde" type="time" size="sm" variant="bordered" value={window.start}
                      onValueChange={(v) => updateWindow(date, index, "start", v)} className="w-28" />
                    <span className="text-xs">a</span>
                    <Input aria-label="Hasta" type="time" size="sm" variant="bordered" value={window.end}
                      onValueChange={(v) => updateWindow(date, index, "end", v)} className="w-28" />
                    <Button isIconOnly size="sm" variant="light" color="danger" aria-label="Quitar franja"
                      onPress={() => setDay(date, dayWindows.filter((_, i) => i !== index))}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                ))}
                <Button isIconOnly size="sm" variant="flat" aria-label="Agregar franja"
                  onPress={() => setDay(date, [...dayWindows, { start: "18:00", end: "22:00" }])}>
                  <Plus size={14} />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex justify-end">
        <Button size="sm" color="primary" onPress={onSave} isLoading={isSaving} className="font-black">
          Guardar {label.toLowerCase()}
        </Button>
      </div>
    </section>
  );
};

export const AvailabilityModal = ({
  isOpen, onClose, tournamentId, categoryId, team, startDate, endDate,
}: AvailabilityModalProps) => {
  const { data, isLoading, isError } = useTeamAvailability(tournamentId, categoryId, team._id, isOpen);
  const save = useSaveTeamAvailability(tournamentId, categoryId, team._id);
  const dates = tournamentDates(startDate, endDate);
  // Local edits only; until the admin edits, the view comes from what the server stored.
  const [edited, setEdited] = useState<Partial<Record<Slot, WindowsByDate>>>({});
  const windowsOf = (slot: Slot): WindowsByDate =>
    edited[slot] ?? (data ? windowsFromBlocks(dates, data.players[slot]) : {});

  const handleSave = async (slot: Slot) => {
    const windows = windowsOf(slot);
    const days: TeamAvailabilityDay[] = dates.map((date) => ({ date, available: windows[date] ?? [] }));
    if (days.some((day) => day.available.some((window) => !window.start || !window.end || window.start >= window.end))) {
      return addToast({ title: "Completá las horas de cada franja, con 'Desde' anterior a 'Hasta'.", color: "warning" });
    }
    try {
      await save.mutateAsync({ player: slot, days });
      setEdited((prev) => ({ ...prev, [slot]: undefined }));
      addToast({ title: "Horarios guardados", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No pudimos guardar los horarios."), color: "danger" });
    }
  };

  const setSlot = (slot: Slot) => (next: WindowsByDate) => setEdited((prev) => ({ ...prev, [slot]: next }));

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="2xl" backdrop="blur" scrollBehavior="inside" className="bg-surface-container-high text-foreground dark">
      <ModalContent>
        <ModalHeader className="flex flex-col gap-1">
          <h2 className="text-xl font-black">Horarios de {team.name}</h2>
          <p className="text-sm font-normal text-on-surface-variant">
            Elegí los días y la franja en que puede jugar cada jugador. Lo que no cargues cuenta como libre.
          </p>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {isLoading && <div className="flex justify-center py-6"><Spinner color="primary" /></div>}
          {isError && <p className="text-sm text-danger">No pudimos cargar los horarios de la pareja.</p>}
          {data && (
            <>
              <PlayerDays
                label={team.player1Name || "Jugador 1"} dates={dates} windows={windowsOf(1)}
                onChange={setSlot(1)} onSave={() => handleSave(1)} isSaving={save.isPending && save.variables?.player === 1}
              />
              <PlayerDays
                label={team.player2Name || "Jugador 2"} dates={dates} windows={windowsOf(2)}
                onChange={setSlot(2)} onSave={() => handleSave(2)} isSaving={save.isPending && save.variables?.player === 2}
              />
            </>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="light" onPress={onClose}>Cerrar</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};
