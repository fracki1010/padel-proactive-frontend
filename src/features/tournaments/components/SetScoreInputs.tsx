import { Input } from "@heroui/react";

import type { SetRow } from "../utils/setRows";

type SetScoreInputsProps = {
  rows: SetRow[];
  onChange: (rows: SetRow[]) => void;
  labelA: string;
  labelB: string;
  size?: "sm" | "md" | "lg";
};

export const SetScoreInputs = ({ rows, onChange, labelA, labelB, size = "md" }: SetScoreInputsProps) => {
  const update = (index: number, side: keyof SetRow, value: string) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [side]: value } : row)));

  return (
    <div className="space-y-2">
      {rows.map((row, index) => (
        <div key={index} className="grid grid-cols-[6rem_1fr_1fr] items-center gap-2">
          <span className="text-xs font-bold text-on-surface-variant">
            {index === 2 ? "Set 3 (opcional)" : `Set ${index + 1}`}
          </span>
          <Input aria-label={`Juegos de ${labelA} en el set ${index + 1}`} type="number" min={0} size={size} variant="bordered"
            value={row.a} onValueChange={(value) => update(index, "a", value)} />
          <Input aria-label={`Juegos de ${labelB} en el set ${index + 1}`} type="number" min={0} size={size} variant="bordered"
            value={row.b} onValueChange={(value) => update(index, "b", value)} />
        </div>
      ))}
    </div>
  );
};
