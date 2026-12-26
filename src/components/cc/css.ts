// Small helpers for the work screens' inline styles.
import type { CSSProperties } from "react";

const seen = new Map<string, CSSProperties>();
// "color: red; flex: 1" -> a style object. Used for the state-dependent bits.
export function css(s?: string): CSSProperties {
  if (!s) return {};
  const hit = seen.get(s);
  if (hit) return hit;
  const o: Record<string, string> = {};
  s.split(";").forEach((p) => {
    const i = p.indexOf(":");
    if (i < 0) return;
    o[p.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = p.slice(i + 1).trim();
  });
  if (seen.size > 500) seen.clear();
  seen.set(s, o);
  return o;
}
// React 18 doesn't type or toggle `inert`; an empty string switches it on.
export const inert = (on: any): any => (on ? { inert: "" } : {});
