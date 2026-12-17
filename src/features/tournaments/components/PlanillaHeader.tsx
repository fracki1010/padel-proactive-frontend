type PlanillaHeaderProps = {
  name: string;
  startDate: string;
  endDate: string;
  venue?: string | null;
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

// Shown only when printing the planilla; hidden on screen.
export const PlanillaHeader = ({ name, startDate, endDate, venue }: PlanillaHeaderProps) => (
  <div className="hidden space-y-1 border-b border-default-300 pb-2 print:block">
    <p className="text-base font-black">{name}</p>
    <p className="text-sm">
      {formatDate(startDate)}
      {endDate !== startDate ? ` al ${formatDate(endDate)}` : ""}
      {" · Sede: "}
      {venue?.trim() || "sin cargar"}
    </p>
    <p className="text-xs italic">Sujeto a modificación</p>
  </div>
);
