import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Felt } from "../components/Felt.tsx";
import { Button, Column, Row } from "../components/ui.tsx";
import { cx } from "../lib/cx.ts";
import { useStep } from "../lib/nav.ts";
import { crossed, makePuzzle } from "../lib/tangle.ts";

const S = 600;
const clamp = (v: number) => Math.min(0.96, Math.max(0.04, v));

export function Untangle() {
  const [level, setLevel] = useState(1);
  const [puzzle, setPuzzle] = useState(() => makePuzzle(1));
  const [held, setHeld] = useState<number | null>(null);
  const [step, setStep] = useStep("play");
  const svg = useRef<SVGSVGElement>(null);
  const bad = useMemo(() => crossed(puzzle), [puzzle]);
  const won = bad.size === 0 && held === null;

  const place = (i: number, x: number, y: number) =>
    setPuzzle((p) => ({ ...p, dots: p.dots.map((d, k) => (k === i ? { x: clamp(x), y: clamp(y) } : d)) }));

  const move = (e: PointerEvent) => {
    if (held === null) return;
    const box = svg.current!.getBoundingClientRect();
    place(held, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
  };
  const key = (e: KeyboardEvent, i: number) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!by) return;
    e.preventDefault();
    const d = puzzle.dots[i]!;
    place(i, d.x + by[0]! * 0.04, d.y + by[1]! * 0.04);
  };
  const go = (n: number) => {
    setLevel(n);
    setPuzzle(makePuzzle(n));
  };

  if (step === "done") {
    return (
      <Column>
        <h1>Hands off the knots, then.</h1>
        <Felt tool="untangle" />
      </Column>
    );
  }

  return (
    <Column className="short:grid-cols-[1fr_auto] short:items-start short:gap-x-6">
      <div className="grid content-start justify-items-start gap-6">
        <h1>{won ? "Undone. Nicely." : "Drag the beads until no strings cross."}</h1>
        <p role="status">{won ? `That was knot ${level}.` : `Knot ${level}. ${bad.size} strings still caught.`}</p>
      </div>
      <svg
        ref={svg}
        viewBox={`0 0 ${S} ${S}`}
        data-testid="puzzle"
        className="aspect-square w-full max-w-[min(640px,62vh)] touch-none justify-self-center rounded-[1.75rem] border border-hair bg-raw/60 shadow-float select-none short:col-start-2 short:row-span-2 short:row-start-1 short:-mt-13 short:h-[calc(100vh-76px)] short:w-auto short:max-w-none"
        onPointerMove={move}
        onPointerUp={() => setHeld(null)}
        onPointerCancel={() => setHeld(null)}
      >
        {puzzle.edges.map(([a, b], i) => (
          <line
            key={i}
            className={cx("stroke-5", bad.has(i) ? "stroke-thread" : "stroke-loose", won && "animate-hum")}
            strokeLinecap="round"
            x1={puzzle.dots[a]!.x * S} y1={puzzle.dots[a]!.y * S}
            x2={puzzle.dots[b]!.x * S} y2={puzzle.dots[b]!.y * S}
          />
        ))}
        {puzzle.dots.map((d, i) => (
          <g
            key={i}
            className={cx("group fill-weft outline-none", held === i ? "cursor-grabbing" : "cursor-grab")}
            transform={`translate(${d.x * S} ${d.y * S})`}
            tabIndex={0}
            role="button"
            aria-label={`Bead ${i + 1}. Move it with the arrow keys.`}
            onKeyDown={(e) => key(e, i)}
            onPointerDown={(e) => {
              svg.current!.setPointerCapture(e.pointerId);
              setHeld(i);
            }}
          >
            <circle r="38" className="fill-transparent" />
            <circle r="15" className="group-focus-visible:stroke-loose group-focus-visible:stroke-8" />
          </g>
        ))}
      </svg>
      <Row>
        {won ? <Button onClick={() => go(level + 1)}>Next knot</Button> : <Button look="quiet" onClick={() => go(level)}>New knot</Button>}
        <Button look="quiet" onClick={() => setStep("done")}>I’m done</Button>
      </Row>
    </Column>
  );
}
