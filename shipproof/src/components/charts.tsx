"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

/**
 * Chart primitives following the validated data-viz palette (dark-surface
 * steps). Status colors are reserved for severity; categorical magnitude
 * uses a single blue hue; the ordinal difficulty ramp uses blue steps that
 * stay ≥2:1 on the dark surface. Marks are thin with 4px rounded data-ends,
 * gridlines hairline, and every chart ships a hover tooltip.
 */

export const CHART = {
  grid: "#26263a",
  axis: "#83839a",
  blue: "#3987e5",
  ordinal: ["#86b6ef", "#3987e5", "#184f95"], // quick → moderate → involved
  status: {
    pass: "#0ca30c",
    warning: "#fab219",
    critical: "#d03b3b",
  },
};

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; payload?: Record<string, unknown> }[];
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-surface-3 px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-foreground">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} className="mt-0.5 text-secondary-fg">
          {entry.name}: <span className="font-medium text-foreground">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

const AXIS_TICK = { fill: CHART.axis, fontSize: 12 };

/** Vertical bars, one status color per severity band (icon+label lives in the surrounding UI). */
export function SeverityBarChart({
  data,
}: {
  data: { name: string; count: number; severity: "pass" | "warning" | "critical" }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} strokeDasharray="0" vertical={false} />
        <XAxis dataKey="name" tick={AXIS_TICK} axisLine={{ stroke: CHART.grid }} tickLine={false} />
        <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="count" name="Issues" barSize={40} radius={[4, 4, 0, 0]}>
          {data.map((d) => (
            <Cell key={d.name} fill={CHART.status[d.severity]} />
          ))}
          <LabelList dataKey="count" position="top" fill="#f2f2f7" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Horizontal single-hue bars for categorical magnitude (issues per category, common mistakes). */
export function HorizontalCountChart({
  data,
  height,
  color = CHART.blue,
}: {
  data: { name: string; count: number }[];
  height?: number;
  color?: string;
}) {
  const h = height ?? Math.max(180, data.length * 34 + 30);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 36, left: 8, bottom: 0 }}
      >
        <CartesianGrid stroke={CHART.grid} horizontal={false} />
        <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="name"
          width={150}
          tick={AXIS_TICK}
          axisLine={{ stroke: CHART.grid }}
          tickLine={false}
        />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="count" name="Issues" barSize={16} radius={[0, 4, 4, 0]} fill={color}>
          <LabelList dataKey="count" position="right" fill="#f2f2f7" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Launch score trend — single series line, no legend needed (title names it). */
export function ScoreTrendChart({
  data,
}: {
  data: { name: string; score: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 12, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} vertical={false} />
        <XAxis dataKey="name" tick={AXIS_TICK} axisLine={{ stroke: CHART.grid }} tickLine={false} />
        <YAxis domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: CHART.axis, strokeDasharray: "3 3" }} />
        <Line
          type="monotone"
          dataKey="score"
          name="Launch score"
          stroke={CHART.blue}
          strokeWidth={2}
          dot={{ r: 4, fill: CHART.blue, stroke: "var(--color-surface)", strokeWidth: 2 }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Fix difficulty — ordinal ramp (light→dark blue = quick→involved). */
export function DifficultyBarChart({
  data,
}: {
  data: { name: string; count: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} vertical={false} />
        <XAxis dataKey="name" tick={AXIS_TICK} axisLine={{ stroke: CHART.grid }} tickLine={false} />
        <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="count" name="Issues" barSize={40} radius={[4, 4, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={d.name} fill={CHART.ordinal[i % CHART.ordinal.length]} />
          ))}
          <LabelList dataKey="count" position="top" fill="#f2f2f7" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
