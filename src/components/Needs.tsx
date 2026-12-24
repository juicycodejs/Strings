import type { ReactNode } from "react";
import type { Need } from "../lib/personal.ts";
import { Icon } from "./Icon.tsx";
import { cx } from "./ui.tsx";

export interface Choice { title: string; body: ReactNode; icon?: Need; href?: string; onClick?: () => void }

/**
 * Big choices, each with a line of explanation. One with nowhere to go is only
 * for reading. `wide` puts them in two columns when there's room.
 */
export function Needs({ choices, wide = false }: { choices: Choice[]; wide?: boolean }) {
  return (
    <ul data-testid="needs" className={cx("w-full border-t border-hair", wide && "wide:grid wide:grid-cols-2 wide:gap-x-12 wide:border-t-0")}>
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
    "grid w-full gap-x-4.5 gap-y-0.5",
    icon && "grid-cols-[2.75rem_1fr] content-center",
    acts ? "group cursor-pointer py-4.5 text-left text-base leading-[1.4] no-underline active:translate-y-px huge:text-control" : "py-4",
  );
  const inside = (
    <>
      {icon && <Icon of={icon} place={place} />}
      <b className="text-xl leading-control font-bold underline-offset-6 decoration-thread decoration-3 group-hover:underline">{title}</b>
      <span className="text-soft">{body}</span>
    </>
  );
  if (href !== undefined) return <a data-tap href={href} className={look}>{inside}</a>;
  if (onClick) return <button onClick={onClick} className={look}>{inside}</button>;
  return <div className={look}>{inside}</div>;
}
