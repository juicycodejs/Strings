import { useLayoutEffect, useRef, useState } from "react";
import { smooth } from "../lib/curve.ts";
import { daysBetween, type CheckIn } from "../lib/store.ts";
import { MOODS } from "./CheckInForm.tsx";

const H = 240;
const PAD = { l: 88, r: 14, t: 18, b: 36 };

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
  const floor = H - PAD.b;
  const pts = [...checkIns]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c) => {
      const d = daysBetween(startedOn, c.date) + 1;
      return {
        ...c, d,
        x: PAD.l + ((d - 1) / (last - 1)) * (w - PAD.l - PAD.r),
        y: PAD.t + ((5 - c.mood) / 4) * (floor - PAD.t),
      };
    });
  const tip = on === null ? null : pts[on];

  return (
    <div ref={box} className="relative w-full">
      <svg className="max-w-full overflow-visible" width={w} height={H} role="img" aria-label="Check-ins by day. The same numbers are in the list below.">
        {MOODS.map((m, i) => {
          const y = PAD.t + ((4 - i) / 4) * (floor - PAD.t);
          return (
            <g key={m}>
              <line className="stroke-hair" x1={PAD.l} x2={w - PAD.r} y1={y} y2={y} />
              <text className="fill-soft text-xs" x={PAD.l - 14} y={y + 4.5} textAnchor="end">{m}</text>
            </g>
          );
        })}
        <text className="fill-soft text-xs" x={PAD.l} y={H - 8}>Day 1</text>
        <text className="fill-soft text-xs" x={w - PAD.r} y={H - 8} textAnchor="end">Day {last}</text>
        <path d={smooth(pts)} className="animate-[draw_1.8s_ease-out_both] fill-none stroke-thread stroke-2" strokeLinecap="round" strokeDasharray={1} pathLength={1} />
        {pts.map((p, i) => (
          <g key={p.date} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)}>
            <circle cx={p.x} cy={p.y} r={14} className="fill-transparent" />
            <circle cx={p.x} cy={p.y} r={on === i ? 7 : 4.5} className="fill-thread stroke-raw stroke-2 transition-[r] duration-200" />
          </g>
        ))}
      </svg>
      {tip && (
        <div className="pointer-events-none absolute w-max max-w-45 -translate-x-1/2 translate-y-[calc(-100%-16px)] rounded-2xl bg-weft px-4 py-2.5 text-[1rem] leading-[1.35] text-raw shadow-float" style={{ left: Math.min(Math.max(tip.x, 90), w - 90), top: tip.y }}>
          <b>{MOODS[tip.mood - 1]}</b> Day {tip.d}{tip.note && <span className="block">{tip.note}</span>}
        </div>
      )}
    </div>
  );
}
