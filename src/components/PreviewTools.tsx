import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "claude-share": HTMLAttributes<HTMLElement>;
      "claude-comment": HTMLAttributes<HTMLElement>;
    }
  }
}

const LOOK = {
  "--claude-color": "var(--weft)",
  "--claude-background": "transparent",
  "--claude-radius": "999px",
  "--claude-height": "3rem",
  "--claude-font-family": "Overlock, sans-serif",
} as CSSProperties;

/**
 * In a claude.ai preview, Share and Comment would float over the tabs. So the
 * page takes them over and puts them in settings. Shows nothing anywhere else.
 */
export function PreviewTools({ children }: { children: (tools: ReactNode) => ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let here = true;
    window.claude?.use?.("ui").then((ui) => { if (here && ui) setOn(true); }, () => {});
    return () => { here = false; };
  }, []);
  return on && children(<span className="flex items-center gap-2.5" style={LOOK}><claude-share /><claude-comment /></span>);
}
