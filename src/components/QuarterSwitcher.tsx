import { formatQuarterKey, shiftQuarter, type QuarterKey } from "../quarter";
import { smallButton } from "./Section";

export function QuarterSwitcher({
  value,
  current,
  onChange,
}: {
  value: QuarterKey;
  current: QuarterKey;
  onChange: (key: QuarterKey) => void;
}) {
  return (
    <nav aria-label="Quarter" className="flex items-center gap-1 font-sans">
      <button
        aria-label="Previous quarter"
        onClick={() => onChange(shiftQuarter(value, -1))}
        className={smallButton}
      >
        ←
      </button>
      <span className="min-w-20 text-center font-medium" aria-live="polite">
        {formatQuarterKey(value)}
      </span>
      <button
        aria-label="Next quarter"
        onClick={() => onChange(shiftQuarter(value, 1))}
        className={smallButton}
      >
        →
      </button>
      {value !== current && (
        <button onClick={() => onChange(current)} className={smallButton}>
          Today
        </button>
      )}
    </nav>
  );
}
