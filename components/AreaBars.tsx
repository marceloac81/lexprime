import React, { useEffect, useRef, useState } from 'react';

export interface AreaDatum {
  name: string;
  value: number;
  color: string;
}

interface AreaBarsProps {
  areas: AreaDatum[];
  total: number;
  theme: 'light' | 'hybrid';
  onNavigate?: () => void;
}

const ROW_DURATION = 900;
const ROW_STAGGER = 60;

// Layout columns (kept in one place so the grid lines align with the bar track)
const LABEL_COL = 112; // px
const VALUE_COL = 76;  // px  (count + percent)
const COL_GAP = 8;     // px  (gap-2)

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const formatPct = (pct: number) => {
  if (pct > 0 && pct < 1) return '<1%';
  return `${Math.round(pct)}%`;
};

// Unified, discreet blue palette (LexPrime identity)
const PALETTE = {
  light: {
    textMain: 'text-slate-900',
    textLabel: 'text-slate-600',
    textMuted: 'text-slate-400',
    track: 'bg-slate-100',
    grid: 'border-slate-200/60',
    rowHover: 'bg-blue-50/60',
    rank: 'bg-slate-100 text-slate-500',
    rankLeader: 'bg-blue-600 text-white',
    footer: 'text-slate-500',
    footerStrong: 'text-slate-800',
    focusRing: 'focus-visible:ring-blue-500/40',
    barBase: 'linear-gradient(90deg, #bfdbfe 0%, #93c5fd 100%)',
    barLeader: 'linear-gradient(90deg, #60a5fa 0%, #2563eb 100%)',
    barHover: 'linear-gradient(90deg, #93c5fd 0%, #3b82f6 100%)',
  },
  hybrid: {
    textMain: 'text-[#e9edef]',
    textLabel: 'text-[#d1d7db]',
    textMuted: 'text-[#8696a0]',
    track: 'bg-[#202c33]',
    grid: 'border-[#354751]/60',
    rowHover: 'bg-[#202c33]/70',
    rank: 'bg-[#202c33] text-[#aebac1]',
    rankLeader: 'bg-blue-500 text-white',
    footer: 'text-[#aebac1]',
    footerStrong: 'text-[#e9edef]',
    focusRing: 'focus-visible:ring-blue-400/50',
    barBase: 'linear-gradient(90deg, #1e3a8a 0%, #3b5fa8 100%)',
    barLeader: 'linear-gradient(90deg, #3b82f6 0%, #60a5fa 100%)',
    barHover: 'linear-gradient(90deg, #2563eb 0%, #60a5fa 100%)',
  },
} as const;

export const AreaBars: React.FC<AreaBarsProps> = ({ areas, total, theme, onNavigate }) => {
  const pal = PALETTE[theme === 'hybrid' ? 'hybrid' : 'light'];
  const safeTotal = total > 0 ? total : 1;
  const maxValue = areas.reduce((m, a) => Math.max(m, a.value), 0) || 1;
  const hasData = areas.length > 0;
  const fullDuration = ROW_DURATION + Math.max(0, areas.length - 1) * ROW_STAGGER;

  // One-shot staggered reveal. Guarded only on completion so StrictMode remounts don't freeze it.
  const [elapsed, setElapsed] = useState(() => (prefersReducedMotion() ? Number.POSITIVE_INFINITY : 0));
  const animationDone = useRef(false);

  useEffect(() => {
    if (animationDone.current || !hasData) return;
    if (prefersReducedMotion()) {
      animationDone.current = true;
      setElapsed(Number.POSITIVE_INFINITY);
      return;
    }
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      if (start === null) start = now;
      const e = now - start;
      setElapsed(e);
      if (e < fullDuration) {
        frame = requestAnimationFrame(step);
      } else {
        animationDone.current = true;
        setElapsed(Number.POSITIVE_INFINITY);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [hasData, fullDuration]);

  const rowProgress = (index: number) =>
    easeOutQuart(clamp01((elapsed - index * ROW_STAGGER) / ROW_DURATION));

  const [hovered, setHovered] = useState<number | null>(null);

  const top3Share = (areas.slice(0, 3).reduce((s, a) => s + a.value, 0) / safeTotal) * 100;
  const hoveredArea = hovered !== null ? areas[hovered] : null;

  if (!hasData) {
    return (
      <div className={`h-52 flex items-center justify-center text-xs ${pal.textMuted}`}>Sem dados suficientes</div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 w-full" onMouseLeave={() => setHovered(null)}>
      {/* Ranked rows */}
      <div
        className="relative"
        role="list"
        aria-label={`Distribuição dos processos por área: ${areas
          .map(a => `${a.name} ${a.value} (${formatPct((a.value / safeTotal) * 100)})`)
          .join(', ')}.`}
      >
        {/* Subtle quarter grid aligned exactly with the bar track */}
        <div
          className="absolute inset-y-0 pointer-events-none"
          style={{ left: LABEL_COL + COL_GAP + 4, right: VALUE_COL + COL_GAP + 4 }}
          aria-hidden="true"
        >
          {[25, 50, 75].map(q => (
            <div key={q} className={`absolute inset-y-0 border-l border-dashed ${pal.grid}`} style={{ left: `${q}%` }} />
          ))}
        </div>

        <ul className="relative flex flex-col gap-[3px]">
          {areas.map((a, i) => {
            const p = rowProgress(i);
            const share = (a.value / safeTotal) * 100;
            const widthPct = (a.value / maxValue) * 100 * p;
            const isLeader = i === 0;
            const isHovered = hovered === i;
            const shownValue = Math.round(a.value * p);

            const barBackground = isHovered ? pal.barHover : isLeader ? pal.barLeader : pal.barBase;

            return (
              <li key={a.name} role="listitem">
                <button
                  type="button"
                  onMouseEnter={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                  onClick={onNavigate}
                  aria-label={`${i + 1}º ${a.name}: ${a.value} processos (${formatPct(share)})`}
                  className={`w-full grid items-center gap-2 rounded-md px-1 py-[3px] text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 ${pal.focusRing} ${
                    isHovered ? pal.rowHover : ''
                  }`}
                  style={{ gridTemplateColumns: `${LABEL_COL - 8}px 1fr ${VALUE_COL}px` }}
                >
                  {/* Rank + name */}
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`shrink-0 w-4 h-4 rounded text-[9px] font-extrabold flex items-center justify-center tabular-nums transition-colors duration-200 ${
                        isLeader ? pal.rankLeader : pal.rank
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span
                      className={`truncate text-[11px] transition-colors duration-200 ${
                        isLeader || isHovered ? `font-bold ${pal.textMain}` : `font-semibold ${pal.textLabel}`
                      }`}
                      title={a.name}
                    >
                      {a.name}
                    </span>
                  </span>

                  {/* Bar */}
                  <span className={`relative block h-[9px] rounded-full overflow-hidden ${pal.track}`}>
                    <span
                      className="absolute inset-y-0 left-0 rounded-full"
                      style={{
                        width: `${Math.max(widthPct, a.value > 0 ? 1.5 * p : 0)}%`,
                        background: barBackground,
                        transition: 'background 200ms ease',
                      }}
                    />
                  </span>

                  {/* Value + share (fixed sub-columns for perfect alignment) */}
                  <span className="grid items-baseline tabular-nums" style={{ gridTemplateColumns: '1fr 34px' }}>
                    <span className={`text-right text-[12px] font-extrabold ${pal.textMain}`}>{shownValue}</span>
                    <span className={`text-right text-[10px] font-medium ${pal.textMuted}`}>{formatPct(share)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Insight footer (switches to hovered area details) */}
      <div className={`flex items-center justify-between gap-2 pt-2 border-t text-[11px] ${pal.grid} ${pal.footer}`}>
        {hoveredArea ? (
          <>
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0 bg-blue-500" />
              <span className={`font-bold truncate ${pal.footerStrong}`}>{hoveredArea.name}</span>
            </span>
            <span className="tabular-nums shrink-0">
              <strong className={pal.footerStrong}>{hoveredArea.value}</strong> de {total} processos
            </span>
          </>
        ) : (
          <>
            <span className="truncate">
              Top 3 concentram <strong className={pal.footerStrong}>{Math.round(top3Share)}%</strong> da carteira
            </span>
            <span className="tabular-nums shrink-0">
              <strong className={pal.footerStrong}>{total}</strong> processos
            </span>
          </>
        )}
      </div>
    </div>
  );
};
