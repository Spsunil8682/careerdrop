"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// Validated pair: mint accent for the main series, navy-blue for the second. Both stay legible on light and dark.
const MINT = "#16b886";
const BLUE = "#3b6fd4";

const axis = { stroke: "currentColor", fontSize: 12, tickLine: false, axisLine: false } as const;
const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function Frame({ title, description, children, empty }: { title: string; description?: string; children: React.ReactNode; empty: boolean }) {
  return (
    <figure className="rounded-xl border bg-card p-4">
      <figcaption className="mb-3"><p className="text-sm font-semibold">{title}</p>{description && <p className="text-xs text-muted-foreground">{description}</p>}</figcaption>
      <div className="h-56 text-muted-foreground" role="img" aria-label={title}>
        {empty ? <p className="flex h-full items-center justify-center text-sm">No data for this period yet</p> : children}
      </div>
    </figure>
  );
}

const tooltipStyle = { contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--popover-foreground)" }, labelFormatter: (l: unknown) => day(String(l)) };

export function DailyAreaChart({ title, description, data, color = MINT }: { title: string; description?: string; data: { day: string; count: number }[]; color?: string }) {
  return (
    <Frame title={title} description={description} empty={data.every((d) => d.count === 0)}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -20, right: 8, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="day" tickFormatter={day} minTickGap={24} {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tooltipStyle} />
          <Area type="monotone" dataKey="count" name={title} stroke={color} fill={color} fillOpacity={0.15} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </Frame>
  );
}

export function DailyBarChart({ title, description, data }: { title: string; description?: string; data: { day: string; count: number }[] }) {
  return (
    <Frame title={title} description={description} empty={data.every((d) => d.count === 0)}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -20, right: 8, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="day" tickFormatter={day} minTickGap={24} {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tooltipStyle} cursor={{ fill: "var(--muted)" }} />
          <Bar dataKey="count" name={title} fill={MINT} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}

export function CommunityChart({ data }: { data: { day: string; whatsapp: number; telegram: number }[] }) {
  return (
    <Frame title="Community clicks" description="WhatsApp and Telegram channel buttons" empty={data.every((d) => d.whatsapp + d.telegram === 0)}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -20, right: 8, top: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="day" tickFormatter={day} minTickGap={24} {...axis} />
          <YAxis allowDecimals={false} {...axis} />
          <Tooltip {...tooltipStyle} cursor={{ fill: "var(--muted)" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="whatsapp" name="WhatsApp" stackId="a" fill={MINT} />
          <Bar dataKey="telegram" name="Telegram" stackId="a" fill={BLUE} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Frame>
  );
}
