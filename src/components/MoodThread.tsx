import { useLayoutEffect, useRef, useState } from "react";
import { daysBetween, type CheckIn } from "../lib/store.ts";
import { MOODS } from "./CheckInForm.tsx";

const H = 220;
const PAD = { l: 84, r: 16, t: 16, b: 32 };

export function MoodThread({ checkIns, startedOn, day }: { checkIns: CheckIn[]; startedOn: string; day: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(280);
  const [on, setOn] = useState<number | null>(null);
  // Measured before the first paint, so the chart never appears at the wrong width.
  useLayoutEffect(() => {
    setW(box.current!.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const last = Math.max(30, day);
  const pts = [...checkIns]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c) => {
      const d = daysBetween(startedOn, c.date) + 1;
      return {
        ...c, d,
        x: PAD.l + ((d - 1) / (last - 1)) * (w - PAD.l - PAD.r),
        y: PAD.t + ((5 - c.mood) / 4) * (H - PAD.t - PAD.b),
      };
    });
  const tip = on === null ? null : pts[on];

  return (
    <div ref={box} className="relative w-full">
      <svg className="max-w-full overflow-visible" width={w} height={H} role="img" aria-label="Check-ins by day. The same numbers are in the list below.">
        {MOODS.map((m, i) => {
          const y = PAD.t + ((4 - i) / 4) * (H - PAD.t - PAD.b);
          return (
            <g key={m}>
              <line className="stroke-hair" x1={PAD.l} x2={w - PAD.r} y1={y} y2={y} />
              <text className="fill-soft text-xs" x={PAD.l - 10} y={y + 4} textAnchor="end">{m}</text>
            </g>
          );
        })}
        <text className="fill-soft text-xs" x={PAD.l} y={H - 6}>Day 1</text>
        <text className="fill-soft text-xs" x={w - PAD.r} y={H - 6} textAnchor="end">Day {last}</text>
        <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} className="animate-[draw_1.8s_ease-out_both] fill-none stroke-thread stroke-[2.5]" strokeLinejoin="round" strokeDasharray={1} pathLength={1} />
        {pts.map((p, i) => (
          <g key={p.date} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)}>
            <circle cx={p.x} cy={p.y} r={14} className="fill-transparent" />
            <circle cx={p.x} cy={p.y} r={on === i ? 7 : 5} className="fill-thread stroke-top stroke-2" />
          </g>
        ))}
      </svg>
      {tip && (
        <div className="pointer-events-none absolute w-max max-w-45 -translate-x-1/2 translate-y-[calc(-100%-14px)] rounded-2xl bg-weft px-3 py-2 text-[1rem] leading-[1.3] text-raw" style={{ left: Math.min(Math.max(tip.x, 90), w - 90), top: tip.y }}>
          <b>{MOODS[tip.mood - 1]}</b> Day {tip.d}{tip.note && <span className="block">{tip.note}</span>}
        </div>
      )}
    </div>
  );
}
