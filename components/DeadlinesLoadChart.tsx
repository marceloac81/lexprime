import React, { useEffect, useRef, useState } from 'react';

export interface DeadlineDayDatum {
  dateKey: string; // YYYY-MM-DD
  dayNum: string;  // DD
  monthNum: string; // MM
  weekdayShort: string; // Seg, Ter...
  isToday: boolean;
  isWeekend: boolean;
  count: number;
}

interface DeadlinesLoadChartProps {
  days: DeadlineDayDatum[];
  theme: 'light' | 'hybrid';
  onNavigate?: () => void;
}

const BAR_DURATION = 750;
const BAR_STAGGER = 35;

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Unified, discreet blue palette (matching AreaBars / LexPrime identity)
const PALETTE = {
  light: {
    textMain: 'text-slate-900',
    textSub: 'text-slate-600',
    textMuted: 'text-slate-400',
    grid: 'border-slate-200/60',
    track: 'bg-slate-100',
    colHover: 'bg-blue-50/60',
    barBase: 'linear-gradient(180deg, #93c5fd 0%, #bfdbfe 100%)',
    barPeak: 'linear-gradient(180deg, #2563eb 0%, #60a5fa 100%)',
    barHover: 'linear-gradient(180deg, #3b82f6 0%, #93c5fd 100%)',
    todayLabel: 'text-blue-600 font-extrabold',
    peakText: 'text-blue-700',
    footer: 'text-slate-500',
    footerStrong: 'text-slate-800',
    focusRing: 'focus-visible:ring-blue-500/40',
  },
  hybrid: {
    textMain: 'text-[#e9edef]',
    textSub: 'text-[#d1d7db]',
    textMuted: 'text-[#8696a0]',
    grid: 'border-[#354751]/60',
    track: 'bg-[#202c33]',
    colHover: 'bg-[#202c33]/80',
    barBase: 'linear-gradient(180deg, #3b5fa8 0%, #1e3a8a 100%)',
    barPeak: 'linear-gradient(180deg, #60a5fa 0%, #3b82f6 100%)',
    barHover: 'linear-gradient(180deg, #60a5fa 0%, #2563eb 100%)',
    todayLabel: 'text-blue-400 font-extrabold',
    peakText: 'text-blue-400',
    footer: 'text-[#aebac1]',
    footerStrong: 'text-[#e9edef]',
    focusRing: 'focus-visible:ring-blue-400/50',
  },
} as const;

export const DeadlinesLoadChart: React.FC<DeadlinesLoadChartProps> = ({ days, theme, onNavigate }) => {
  const pal = PALETTE[theme === 'hybrid' ? 'hybrid' : 'light'];
  const totalInWindow = days.reduce((sum, d) => sum + d.count, 0);
  const maxCount = days.reduce((m, d) => Math.max(m, d.count), 0);
  const peakDay = maxCount > 0 ? days.find(d => d.count === maxCount) : null;
  const fullDuration = BAR_DURATION + Math.max(0, days.length - 1) * BAR_STAGGER;

  const [elapsed, setElapsed] = useState(() => (prefersReducedMotion() ? Number.POSITIVE_INFINITY : 0));
  const animationDone = useRef(false);

  useEffect(() => {
    if (animationDone.current || days.length === 0) return;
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
  }, [days.length, fullDuration]);

  const barProgress = (index: number) =>
    easeOutQuart(clamp01((elapsed - index * BAR_STAGGER) / BAR_DURATION));

  const [hovered, setHovered] = useState<number | null>(null);
  const hoveredDay = hovered !== null ? days[hovered] : null;

  return (
    <div className="flex flex-col gap-2.5 w-full" onMouseLeave={() => setHovered(null)}>
      {/* Vertical bars area */}
      <div
        className="relative pt-2 pb-0.5"
        role="img"
        aria-label={`Carga de prazos nos próximos 14 dias: ${totalInWindow} prazos no total.${
          peakDay ? ` Dia mais cheio: ${peakDay.weekdayShort}, ${peakDay.dayNum}/${peakDay.monthNum} com ${peakDay.count} prazos.` : ''
        }`}
      >
        {/* Subtle horizontal reference lines */}
        <div className="absolute inset-x-0 top-4 bottom-8 pointer-events-none flex flex-col justify-between" aria-hidden="true">
          <div className={`border-t border-dashed ${pal.grid}`} />
          <div className={`border-t border-dashed ${pal.grid}`} />
          <div className={`border-t ${pal.grid}`} />
        </div>

        <div
          className="relative grid gap-0.5 items-end"
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        >
          {days.map((day, i) => {
            const p = barProgress(i);
            const barPct = maxCount > 0 && day.count > 0 ? Math.max(14, (day.count / maxCount) * 100) * p : 0;
            const isHovered = hovered === i;
            const isPeak = maxCount > 0 && day.count === maxCount;
            const barBackground = isHovered ? pal.barHover : isPeak ? pal.barPeak : pal.barBase;

            return (
              <button
                key={day.dateKey}
                type="button"
                onMouseEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                onClick={onNavigate}
                title={`${day.isToday ? 'Hoje' : day.weekdayShort}, ${day.dayNum}/${day.monthNum}: ${day.count} ${day.count === 1 ? 'prazo' : 'prazos'}`}
                aria-label={`${day.isToday ? 'Hoje' : day.weekdayShort}, ${day.dayNum}/${day.monthNum}: ${day.count} ${day.count === 1 ? 'prazo' : 'prazos'}`}
                className={`flex flex-col items-center gap-1 py-1 rounded-md transition-colors duration-200 focus:outline-none focus-visible:ring-2 ${pal.focusRing} ${
                  isHovered ? pal.colHover : ''
                }`}
              >
                {/* Vertical track + bar with value attached right above bar */}
                <div className="w-full h-[96px] flex flex-col items-center justify-end">
                  <span
                    className={`text-[10px] leading-none tabular-nums mb-1 transition-colors duration-200 ${
                      day.count > 0
                        ? (isPeak || isHovered ? `font-extrabold ${pal.peakText}` : `font-bold ${pal.textMain}`)
                        : 'opacity-0 select-none'
                    }`}
                  >
                    {day.count > 0 ? day.count : '0'}
                  </span>
                  <div className={`w-[10px] flex-1 max-h-[78px] rounded-full overflow-hidden flex items-end ${pal.track}`}>
                    {day.count > 0 && (
                      <div
                        className="w-full rounded-full"
                        style={{
                          height: `${barPct}%`,
                          background: barBackground,
                          transition: 'background 200ms ease',
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* Day number + weekday initial */}
                <div className="flex flex-col items-center leading-none gap-0.5 tabular-nums">
                  <span
                    className={`text-[10px] ${
                      day.isToday
                        ? pal.todayLabel
                        : isHovered
                          ? `font-bold ${pal.textMain}`
                          : day.isWeekend
                            ? `font-medium opacity-55 ${pal.textMuted}`
                            : `font-semibold ${pal.textSub}`
                    }`}
                  >
                    {day.dayNum}
                  </span>
                  <span className={`text-[8.5px] uppercase ${day.isToday ? pal.todayLabel : `font-medium ${pal.textMuted}`}`}>
                    {day.weekdayShort.charAt(0)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Insight footer (matching AreaBars) */}
      <div className={`flex items-center justify-between gap-2 pt-2 border-t text-[11px] ${pal.grid} ${pal.footer}`}>
        {hoveredDay ? (
          <>
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full shrink-0 bg-blue-500" />
              <span className={`font-bold truncate ${pal.footerStrong}`}>
                {hoveredDay.isToday ? 'Hoje' : hoveredDay.weekdayShort}, {hoveredDay.dayNum}/{hoveredDay.monthNum}
              </span>
            </span>
            <span className="tabular-nums shrink-0">
              <strong className={pal.footerStrong}>{hoveredDay.count}</strong> {hoveredDay.count === 1 ? 'prazo' : 'prazos'}
            </span>
          </>
        ) : peakDay ? (
          <>
            <span className="truncate">
              Pico: <strong className={pal.footerStrong}>{peakDay.weekdayShort}, {peakDay.dayNum}/{peakDay.monthNum}</strong> ({peakDay.count})
            </span>
            <span className="tabular-nums shrink-0">
              <strong className={pal.footerStrong}>{totalInWindow}</strong> em 14 dias
            </span>
          </>
        ) : (
          <span className="truncate">Nenhum prazo previsto nos próximos 14 dias.</span>
        )}
      </div>
    </div>
  );
};
