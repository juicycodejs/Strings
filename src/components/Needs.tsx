import type { ReactNode } from "react";
import { Glyph } from "./Glyph.tsx";
import { Icon, type IconName } from "./Icon.tsx";
import { cx } from "../lib/cx.ts";

export interface Choice { title: string; body: ReactNode; icon?: IconName; href?: string; onClick?: () => void }

/**
 * Big choices, each with a line of explanation. One with nowhere to go is only
 * for reading. `wide` puts them in columns when there's room.
 */
export function Needs({ choices, wide = false, testid = "needs" }: { choices: Choice[]; wide?: boolean | 3; testid?: string }) {
  return (
    <ul data-testid={testid} className={cx("w-full border-t border-hair", wide && "wide:grid wide:gap-x-14 wide:border-t-0", wide === 3 ? "wide:grid-cols-3" : wide && "wide:grid-cols-2")}>
      {choices.map((c, i) => (
        <li key={c.title} className={cx("border-b border-hair", wide && "wide:border-t wide:border-b-0")}>
          <Item {...c} place={i} />
        </li>
      ))}
    </ul>
  );
}

function Item({ title, body, icon, href, onClick, place }: Choice & { place: number }) {
  const acts = href !== undefined || onClick !== undefined;
  const look = cx(
    "grid items-center gap-x-4.5 gap-y-1",
    icon && acts ? "grid-cols-[3.25rem_1fr_auto]" : icon ? "grid-cols-[3.25rem_1fr]" : "grid-cols-[1fr_auto]",
    acts
      ? "group -mx-3 w-[calc(100%+1.5rem)] cursor-pointer rounded-2xl px-3 py-5 text-left leading-[1.4] no-underline transition-colors hover:bg-raw/45"
      : "w-full py-4.5",
  );
  const inside = (
    <>
      {icon && <Icon of={icon} place={place} />}
      <b className="font-display text-lg leading-[1.25] font-normal">{title}</b>
      {acts && <Glyph of="next" className="col-start-[-2] row-span-2 row-start-1 size-5 text-soft transition-[translate,color] duration-300 group-hover:translate-x-1 group-hover:text-thread" />}
      <span className={cx("self-start text-soft", icon && "col-start-2")}>{body}</span>
    </>
  );
  if (href !== undefined) return <a data-tap href={href} className={look}>{inside}</a>;
  if (onClick) return <button onClick={onClick} className={look}>{inside}</button>;
  return <div className={look}>{inside}</div>;
}
