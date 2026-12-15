import {
  addToast, Button, Chip, Select, SelectItem, Spinner,
} from "@heroui/react";
import {
  ArrowLeft, CalendarClock, CalendarRange, CheckCircle2, ChevronRight, GitBranch, Layers, MapPin, Trophy, Users, XCircle,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams, Link } from "react-router-dom";

import { fieldSelectClassNames } from "../../../components/ui/fieldStyles";
import { useConfirm } from "../../../hooks/useConfirm";
import { useCourts } from "../../../hooks/useData";
import { getApiConflicts, getErrorMessage } from "../../../services/apiError";
import type {
  TournamentCategory, TournamentConflict,
} from "../../../services/tournamentService";
import { BracketView } from "../components/BracketView";
import { CategoryRanking } from "../components/CategoryRanking";
import { CategoryList } from "../components/CategoryList";
import { MatchList } from "../components/MatchList";
import { TeamList } from "../components/TeamList";
import { TournamentConflictsModal } from "../components/TournamentConflictsModal";
import { ZonePhasePanel } from "../components/ZonePhasePanel";
import { TOURNAMENT_STATUS_META } from "../constants";
import { courtName } from "../utils/bracket";
import {
  useActivateTournament, useCancelTournament, useCategories, useCompleteTournament,
  useTeams, useTournament,
} from "../hooks/useTournaments";

type TournamentDetailProps = { tournamentId: string };

type TournamentSection = "categorias" | "parejas" | "llaves" | "programacion" | "ranking";

// Each section is its own screen, addressed as /torneos/:id/<section>.
const SECTION_ITEMS: { key: TournamentSection; title: string; description: string; icon: LucideIcon }[] = [
  { key: "categorias", title: "Categorías", description: "Armá y editá las categorías del torneo", icon: Layers },
  { key: "parejas", title: "Parejas", description: "Inscribí y gestioná las parejas de cada categoría", icon: Users },
  { key: "llaves", title: "Llaves", description: "Cuadro de eliminación y resultados", icon: GitBranch },
  { key: "programacion", title: "Programación", description: "Zonas, horarios y cancha de cada partido", icon: CalendarClock },
  { key: "ranking", title: "Ranking", description: "Posiciones de las parejas en cada categoría", icon: Trophy },
];

const isSection = (value: string): value is TournamentSection =>
  SECTION_ITEMS.some((item) => item.key === value);

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} className="scroll-mt-4 space-y-3">
    <h2 className="px-1 text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">{title}</h2>
    {children}
  </section>
);

const CategoryPicker = ({ categories, categoryId, onChange }: {
  categories: TournamentCategory[];
  categoryId: string;
  onChange: (id: string) => void;
}) => (
  categories.length === 0 ? (
    <p className="text-sm text-on-surface-variant">
      Creá una categoría para usar estas secciones.
    </p>
  ) : (
    <Select
      aria-label="Categoría"
      selectedKeys={categoryId ? [categoryId] : []}
      onSelectionChange={(keys) => { const [key] = Array.from(keys); if (key) onChange(String(key)); }}
      variant="bordered" size="lg" classNames={fieldSelectClassNames.lg}
    >
      {categories.map((category) => <SelectItem key={category._id}>{category.name}</SelectItem>)}
    </Select>
  )
);

export const TournamentDetail = ({ tournamentId }: TournamentDetailProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: tournament, isLoading, isError } = useTournament(tournamentId);
  const { data: categoriesData } = useCategories(tournamentId);
  const { data: courtsData } = useCourts();
  const activateTournament = useActivateTournament();
  const completeTournament = useCompleteTournament();
  const cancelTournament = useCancelTournament();
  const [conflicts, setConflicts] = useState<TournamentConflict[] | null>(null);

  // The screen is the third path segment; no segment means the tournament summary.
  const segment = location.pathname.split("/").filter(Boolean)[2] ?? "";
  const section: TournamentSection | null = isSection(segment) ? segment : null;

  // The selected category travels in the URL, so it survives reloads and back navigation.
  const selectedCategoryId = searchParams.get("categoria") ?? "";
  const setSelectedCategoryId = (categoryId: string) => setSearchParams({ categoria: categoryId }, { replace: true });

  const categories = categoriesData ?? [];
  const courts = courtsData?.data ?? [];
  const activeCategoryId = categories.some((category) => category._id === selectedCategoryId) ? selectedCategoryId : categories[0]?._id || "";
  const activeCategory = categories.find((category) => category._id === activeCategoryId);
  const { data: teamsData } = useTeams(tournamentId, activeCategoryId, true);
  const teams = teamsData ?? [];
  // Teams are loaded for the selected category only, so the tile names it.
  const teamsTileLabel = `Parejas${activeCategory ? ` · ${activeCategory.name}` : ""}`;
  const teamsTileValue = teamsData ? String(teams.filter((team) => team.status !== "withdrawn").length) : "…";

  const handleActivate = async () => {
    const confirmed = await confirm("Al activar el torneo sus canchas quedarán bloqueadas. Las reservas existentes no se cancelan.", { title: "Activar torneo", confirmText: "Activar" });
    if (!confirmed) return;
    try {
      await activateTournament.mutateAsync({ id: tournamentId });
      addToast({ title: "Torneo activado", color: "success" });
    } catch (error) {
      const conflictList = getApiConflicts(error);
      if (conflictList) return setConflicts(conflictList);
      addToast({ title: getErrorMessage(error, "No se pudo activar el torneo"), color: "danger" });
    }
  };

  const handleConfirmConflicts = async () => {
    try {
      await activateTournament.mutateAsync({ id: tournamentId, confirmConflicts: true });
      setConflicts(null);
      addToast({ title: "Torneo activado", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No se pudo activar el torneo"), color: "danger" });
    }
  };

  const handleComplete = async () => {
    const confirmed = await confirm("¿Finalizar el torneo? Las canchas se liberan y el torneo queda cerrado.", { title: "Finalizar torneo", confirmText: "Finalizar" });
    if (!confirmed) return;
    try {
      await completeTournament.mutateAsync(tournamentId);
      addToast({ title: "Torneo finalizado", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No se pudo finalizar el torneo"), color: "danger" });
    }
  };

  const handleCancel = async () => {
    const confirmed = await confirm("¿Cancelar el torneo? Se liberan las canchas y no se puede reactivar.", { title: "Cancelar torneo", variant: "danger", confirmText: "Cancelar torneo", cancelText: "Volver" });
    if (!confirmed) return;
    try {
      await cancelTournament.mutateAsync(tournamentId);
      addToast({ title: "Torneo cancelado", color: "success" });
    } catch (error) {
      addToast({ title: getErrorMessage(error, "No se pudo cancelar el torneo"), color: "danger" });
    }
  };

  const handleManageTeams = (categoryId: string) => {
    navigate(`/torneos/${tournamentId}/parejas?categoria=${categoryId}`);
  };

  if (isLoading) return <div className="flex justify-center py-20"><Spinner color="primary" /></div>;

  if (isError || !tournament) {
    return (
      <div className="space-y-4">
        <Button variant="flat" startContent={<ArrowLeft size={16} />} onPress={() => navigate("/torneos")} className="font-bold">Volver a torneos</Button>
        <div className="flex flex-col items-center justify-center min-h-[240px] text-center p-8 bg-dark-200 rounded-md border border-black/5 dark:border-white/5">
          <Trophy size={44} className="text-on-surface-variant mb-3" />
          <h3 className="text-lg font-bold text-foreground">No encontramos el torneo</h3>
          <p className="text-sm text-on-surface-variant">Puede que se haya eliminado o no tengas acceso.</p>
        </div>
      </div>
    );
  }

  const status = TOURNAMENT_STATUS_META[tournament.status];

  if (section) {
    const current = SECTION_ITEMS.find((item) => item.key === section);
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <Link to={`/torneos/${tournamentId}`} className="inline-flex min-h-[44px] -my-2 items-center gap-1.5 self-start text-sm font-semibold text-primary hover:opacity-80">
          <ArrowLeft size={18} aria-hidden="true" /> Volver al torneo
        </Link>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-black tracking-tight text-foreground">{current?.title}</h1>
          <span className="truncate text-sm text-on-surface-variant">· {tournament.name}</span>
        </div>

        {section === "categorias" && (
          <CategoryList tournamentId={tournamentId} onManageTeams={handleManageTeams} />
        )}

        {section !== "categorias" && (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Categoría</p>
            <CategoryPicker categories={categories} categoryId={activeCategoryId} onChange={setSelectedCategoryId} />
          </div>
        )}

        {section === "parejas" && (
          <Section id="seccion-parejas" title="Parejas">
            {activeCategoryId && (
              <TeamList
                key={activeCategoryId} tournamentId={tournamentId} categoryId={activeCategoryId}
                categoryName={activeCategory?.name ?? "la categoría"} maxTeams={activeCategory?.maxTeams}
                startDate={tournament?.startDate} endDate={tournament?.endDate}
              />
            )}
          </Section>
        )}

        {section === "llaves" && (
          <>
            <Section id="seccion-llaves" title="Llaves">
              {activeCategory && (
                <BracketView
                  tournamentId={tournamentId} tournament={tournament}
                  category={activeCategory} teams={teams}
                />
              )}
            </Section>
          </>
        )}

        {section === "ranking" && (
          <Section id="seccion-ranking" title="Ranking">
            {activeCategoryId && <CategoryRanking tournamentId={tournamentId} categoryId={activeCategoryId} />}
          </Section>
        )}

        {section === "programacion" && (
          <>
            <Section id="seccion-programacion" title="Programación">
              {activeCategory && (
                <ZonePhasePanel tournament={tournament} categoryId={activeCategory._id} courts={courts} />
              )}
            </Section>
            <Section id="seccion-resultados" title="Resultados">
              {activeCategory && (
                <MatchList
                  mode="results" tournamentId={tournamentId} tournament={tournament}
                  category={activeCategory} teams={teams}
                />
              )}
            </Section>
          </>
        )}

        <TournamentConflictsModal
          isOpen={Boolean(conflicts)}
          conflicts={conflicts}
          courts={courts}
          onClose={() => setConflicts(null)}
          onConfirm={handleConfirmConflicts}
          isLoading={activateTournament.isPending}
          description="Activar el torneo bloqueará las canchas, pero no cancelará estas reservas. Revisalas antes de continuar."
          confirmText="Activar de todos modos"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Link to="/torneos" className="inline-flex min-h-[44px] -my-2 items-center gap-1.5 self-start text-sm font-semibold text-primary hover:opacity-80">
        <ArrowLeft size={18} aria-hidden="true" /> Volver a torneos
      </Link>

      <header className="flex flex-col gap-3 rounded-2xl bg-surface-container-low p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
              <Trophy size={24} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold uppercase tracking-widest text-primary">Torneo · Admin</span>
              <h1 className="truncate text-xl font-black leading-tight tracking-tight text-foreground">{tournament.name}</h1>
              <Chip size="sm" variant="flat" color={status.color} className="mt-1 font-bold">{status.label}</Chip>
            </div>
          </div>
        </div>
        {tournament.description?.trim() && <p className="text-sm text-on-surface-variant">{tournament.description}</p>}
        <div className="flex flex-col gap-1.5 pt-1 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-2"><CalendarRange size={15} className="shrink-0 text-secondary" aria-hidden="true" />{tournament.startDate} → {tournament.endDate}</span>
          <span className="inline-flex items-center gap-2"><MapPin size={15} className="shrink-0 text-secondary" aria-hidden="true" /><span className="truncate">{tournament.courts.map((courtId) => courtName(courts, courtId)).join(", ") || "Sin canchas asignadas"}</span></span>
        </div>
        {(tournament.status === "draft" || tournament.status === "in_progress") && (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {tournament.status === "draft" && (
              <Button color="primary" startContent={<CheckCircle2 size={16} />} onPress={handleActivate} isLoading={activateTournament.isPending} className="col-span-2 font-black">
                Activar torneo
              </Button>
            )}
            {tournament.status === "in_progress" && (
              <Button color="primary" startContent={<CheckCircle2 size={16} />} onPress={handleComplete} isLoading={completeTournament.isPending} className="font-black">
                Finalizar torneo
              </Button>
            )}
            <Button variant="bordered" color="danger" startContent={<XCircle size={16} />} onPress={handleCancel} isLoading={cancelTournament.isPending} className={`font-bold ${tournament.status === "draft" ? "col-span-2" : ""}`}>
              Cancelar torneo
            </Button>
          </div>
        )}
      </header>

      <dl className="grid grid-cols-3 gap-2.5">
        {[["Categorías", String(categories.length)], ["Canchas", String(tournament.courts.length)], [teamsTileLabel, teamsTileValue]].map(([label, value]) => (
          <div key={label} className="flex flex-col items-center gap-1 rounded-2xl bg-surface-container p-3.5 text-center shadow-sm">
            <dt className="text-xs font-medium text-on-surface-variant">{label}</dt><dd className="text-xl font-black leading-none text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Secciones del torneo">
        <p className="mb-3 px-1 text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">Secciones</p>
        <ul className="flex flex-col gap-3">
          {SECTION_ITEMS.map((item) => (
            <li key={item.key}>
              <Link
                to={`/torneos/${tournamentId}/${item.key}`}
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

      <TournamentConflictsModal
        isOpen={Boolean(conflicts)}
        conflicts={conflicts}
        courts={courts}
        onClose={() => setConflicts(null)}
        onConfirm={handleConfirmConflicts}
        isLoading={activateTournament.isPending}
        description="Activar el torneo bloqueará las canchas, pero no cancelará estas reservas. Revisalas antes de continuar."
        confirmText="Activar de todos modos"
      />
    </div>
  );
};
