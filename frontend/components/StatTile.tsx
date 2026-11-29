import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StatTileColor = "red" | "blue" | "green" | "amber";

const ICON_STYLES: Record<StatTileColor, string> = {
  red: "bg-accent-red/15 text-accent-red",
  blue: "bg-accent-blue/15 text-accent-blue",
  green: "bg-accent-green/15 text-accent-green",
  amber: "bg-amber-400/15 text-amber-400",
};

// The soft colored light in the card's top-right corner
const GLOW_STYLES: Record<StatTileColor, string> = {
  red: "bg-accent-red/20",
  blue: "bg-accent-blue/20",
  green: "bg-accent-green/20",
  amber: "bg-amber-400/20",
};

export interface StatTileProps {
  label: string;
  value: string;
  icon: LucideIcon;
  color: StatTileColor;
}

// A number card: label and icon on top, the value below, with a soft glow
// in the card's color. Used by the dashboard and both profile pages.
export function StatTile({ label, value, icon: Icon, color }: StatTileProps) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-border-hover">
      <span
        className={cn(
          "pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl",
          GLOW_STYLES[color],
        )}
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-2">
        <p className="truncate pt-1 text-xs font-medium uppercase tracking-wide text-text-tertiary">
          {label}
        </p>
        <span
          className={cn(
            "flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg",
            ICON_STYLES[color],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <p className="relative mt-1 text-2xl font-bold tabular-nums text-text-primary">
        {value}
      </p>
    </div>
  );
}
