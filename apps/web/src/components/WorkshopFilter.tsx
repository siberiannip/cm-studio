import { Wrench } from "lucide-react";
import type { WorkshopLevel } from "@cm-studio/shared";
import { WORKSHOP_OPTIONS } from "../lib/workshop";

interface WorkshopFilterProps {
  value: WorkshopLevel;
  onChange: (next: WorkshopLevel) => void;
  compact?: boolean;
  label?: string;
}

export function WorkshopFilter({
  value,
  onChange,
  compact = false,
  label = "เครื่องมือช่าง",
}: WorkshopFilterProps) {
  return (
    <section
      aria-label={label}
      className={`no-print rounded-2xl border border-wood-border bg-wood-surface ${
        compact ? "p-3.5 sm:p-4" : "p-4 sm:p-5"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-wood-text">
          <Wrench className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          <span>{label}</span>
        </div>
        <span className="text-xs text-wood-muted">
          เลือกตามเครื่องมือที่มีเพื่อปรับคำแนะนำให้เหมาะสม
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {WORKSHOP_OPTIONS.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={`flex h-full flex-col rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? "border-wood-accent bg-wood-soft/80 text-wood-text ring-1 ring-wood-accent/40"
                  : "border-wood-border bg-wood-bg/60 text-wood-text hover:border-wood-accent/50 hover:bg-wood-soft/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold leading-tight">
                  {option.shortLabel}
                </span>
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                    active
                      ? "border-wood-accent bg-wood-accent"
                      : "border-wood-muted/50 bg-transparent"
                  }`}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-[11px] leading-snug text-wood-muted">
                {option.description}
              </p>
              <p className="mt-auto pt-1.5 text-[10px] leading-snug text-wood-accent-dark">
                <strong>เครื่องมือ:</strong> {option.examples}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
