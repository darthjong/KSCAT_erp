import type { LucideIcon } from 'lucide-react';

export type KpiTone = 'accent' | 'emerald' | 'sky' | 'amber' | 'rose' | 'slate';

export interface ErpKpiItem {
  id: string;
  label: string;
  value: string;
  sublabel?: string;
  icon: LucideIcon;
  tone?: KpiTone;
  progressPct?: number;
  active?: boolean;
  onClick?: () => void;
}

const TONE_STYLES: Record<
  KpiTone,
  { iconWrap: string; value: string; bar: string; activeRing: string }
> = {
  accent: {
    iconWrap:
      'bg-orange-500/12 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300 border border-orange-500/20',
    value: 'text-zinc-900 dark:text-white',
    bar: 'from-orange-500 to-amber-400',
    activeRing: 'ring-2 ring-orange-500/50 border-orange-500/50',
  },
  emerald: {
    iconWrap:
      'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300 border border-emerald-500/20',
    value: 'text-emerald-700 dark:text-emerald-300',
    bar: 'from-emerald-500 to-teal-400',
    activeRing: 'ring-2 ring-emerald-500/50 border-emerald-500/50',
  },
  sky: {
    iconWrap:
      'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300 border border-sky-500/20',
    value: 'text-zinc-900 dark:text-white',
    bar: 'from-sky-500 to-indigo-400',
    activeRing: 'ring-2 ring-sky-500/50 border-sky-500/50',
  },
  amber: {
    iconWrap:
      'bg-amber-500/12 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/20',
    value: 'text-amber-700 dark:text-amber-300',
    bar: 'from-amber-500 to-orange-400',
    activeRing: 'ring-2 ring-amber-500/50 border-amber-500/50',
  },
  rose: {
    iconWrap:
      'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300 border border-rose-500/20',
    value: 'text-rose-700 dark:text-rose-300',
    bar: 'from-rose-500 to-pink-400',
    activeRing: 'ring-2 ring-rose-500/50 border-rose-500/50',
  },
  slate: {
    iconWrap:
      'bg-zinc-500/10 text-zinc-700 dark:bg-white/10 dark:text-zinc-200 border border-zinc-400/20 dark:border-white/10',
    value: 'text-zinc-900 dark:text-white',
    bar: 'from-zinc-400 to-zinc-600 dark:from-zinc-500 dark:to-zinc-300',
    activeRing: 'ring-2 ring-zinc-400/50 border-zinc-400/50',
  },
};

export function ErpKpiStrip({ items }: { items: ErpKpiItem[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {items.map((item, idx) => {
        const tone = TONE_STYLES[item.tone ?? 'accent'];
        const Icon = item.icon;
        const interactive = typeof item.onClick === 'function';
        const pct =
          typeof item.progressPct === 'number'
            ? Math.max(0, Math.min(100, item.progressPct))
            : null;
        const className = `erp-glass erp-fade-up group relative overflow-hidden rounded-2xl p-4 text-left transition-all duration-200 ${
          interactive
            ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg dark:hover:shadow-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500'
            : ''
        } ${item.active ? tone.activeRing : ''}`;
        const style = { animationDelay: `${idx * 45}ms` };

        const inner = (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400 truncate">
                  {item.label}
                </p>
                <p className={`mt-1.5 text-xl font-bold tracking-tight font-mono tabular-nums truncate ${tone.value}`}>
                  {item.value}
                </p>
              </div>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ${
                  interactive ? 'group-hover:scale-105' : ''
                } ${tone.iconWrap}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>

            {item.sublabel && (
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {item.sublabel}
              </p>
            )}

            {pct !== null && (
              <div className="mt-3 h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${tone.bar} transition-all duration-500`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
          </>
        );

        if (interactive) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-pressed={item.active}
              className={className}
              style={style}
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.id} className={className} style={style}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
