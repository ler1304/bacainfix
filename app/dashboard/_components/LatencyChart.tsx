"use client";

import { useSyncExternalStore } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChatLog } from "./types";

// Warna grafik dibaca dari token CSS supaya ikut mode gelap. ThemeToggle
// mengirim event "bacain-theme" setiap kali tema berganti.
function subscribe(cb: () => void) {
  window.addEventListener("bacain-theme", cb);
  return () => window.removeEventListener("bacain-theme", cb);
}
const readTokens = () => {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return [v("--accent"), v("--border"), v("--muted"), v("--surface"), v("--foreground")].join("|");
};

export function LatencyChart({ logs }: { logs: ChatLog[] }) {
  const tokens = useSyncExternalStore(subscribe, readTokens, () => "");
  if (!tokens) return null;
  const [accent, border, muted, surface, foreground] = tokens.split("|");

  const data = logs
    .slice(0, 12)
    .reverse()
    .map((l, i) => ({ n: i + 1, detik: +(l.latencyMs / 1000).toFixed(2), query: l.query }));

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={border} />
          <XAxis dataKey="n" tick={{ fill: muted, fontSize: 12 }} axisLine={{ stroke: border }} tickLine={false} />
          <YAxis tick={{ fill: muted, fontSize: 12 }} axisLine={false} tickLine={false} unit=" s" />
          <Tooltip
            cursor={{ fill: border, opacity: 0.4 }}
            contentStyle={{ background: surface, border: `1px solid ${border}`, borderRadius: 8, color: foreground, fontSize: 12 }}
            labelFormatter={(_, p) => String(p?.[0]?.payload?.query ?? "")}
            formatter={(v) => [`${v} detik`, "Latensi"]}
          />
          <Bar dataKey="detik" fill={accent} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
