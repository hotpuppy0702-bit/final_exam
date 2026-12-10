"use client";

import { useMemo, useState } from "react";
import type { CourseRow } from "./TimetableDashboard";

interface ChartDatum {
  label: string;
  value: number;
  unit: string;
  extra?: string;
}

const COLORS = [
  "#004A98", // INU deep blue
  "#1D6FD8", // bright blue
  "#4A90E2", // sky blue
  "#10b981", // emerald
  "#f59e0b", // amber
  "#6366f1", // indigo
  "#14b8a6", // teal
  "#f97316", // orange
  "#64748b", // slate
];

const DAY_ORDER = ["월", "화", "수", "목", "금", "토", "일"];

function extractDays(row: CourseRow): string[] {
  const src = row["시간표(시간)"] || row["시간표(교시)"] || "";
  const matches = src.match(/(월|화|수|목|금|토|일)\(/g);
  if (!matches) return [];
  const unique = new Set(matches.map((m) => m[0]));
  return Array.from(unique);
}

function extractStartTimes(row: CourseRow): string[] {
  const src = row["시간표(시간)"] || "";
  const matches = src.match(/\b(\d{2}:\d{2})~/g);
  if (!matches) return [];
  const unique = new Set(matches.map((m) => m.slice(0, 5)));
  return Array.from(unique);
}

function EmptyChart({ title, reason }: { title: string; reason: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between min-h-[280px]">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
        <p className="text-sm font-semibold text-slate-400">데이터 없음</p>
        <p className="text-xs text-slate-400 mt-1">{reason}</p>
      </div>
    </div>
  );
}

function BarChartCard({
  title,
  subtitle,
  data,
  formatValue,
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
  formatValue?: (v: number) => string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return <EmptyChart title={title} reason="집계 가능한 데이터가 없습니다." />;
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const active = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {active && (
          <div className="rounded-lg bg-slate-900 text-white px-2.5 py-1 text-xs shrink-0">
            <span className="font-medium">{active.label}: </span>
            <span className="font-bold">
              {formatValue ? formatValue(active.value) : active.value.toLocaleString()}
              {active.unit}
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 flex items-end gap-2 pt-4 pb-1 min-h-[200px] overflow-x-auto">
        {data.map((d, idx) => {
          const heightPct = Math.max(4, Math.round((d.value / maxVal) * 100));
          const isActive = activeIdx === idx;
          return (
            <button
              key={d.label}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(isActive ? null : idx)}
              className="flex-1 min-w-[36px] flex flex-col items-center gap-1.5 group cursor-pointer focus:outline-none"
            >
              <div className="w-full h-36 flex items-end justify-center">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full max-w-[36px] rounded-t-md transition-colors ${
                    isActive
                      ? "bg-[#003875]"
                      : "bg-[#004A98] group-hover:bg-[#1D6FD8]"
                  }`}
                />
              </div>
              <span className="text-[11px] text-slate-600 truncate max-w-[56px]">
                {d.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function HorizontalBarChartCard({
  title,
  data,
}: {
  title: string;
  data: ChartDatum[];
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return <EmptyChart title={title} reason="담당 교수 데이터가 없습니다." />;
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const active = activeIdx !== null ? data[activeIdx] : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {active && (
          <div className="rounded-lg bg-slate-900 text-white px-2.5 py-1 text-xs shrink-0">
            <span className="font-medium">{active.label}: </span>
            <span className="font-bold">
              {active.value.toLocaleString()}
              {active.unit}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {data.map((d, idx) => {
          const widthPct = Math.max(4, Math.round((d.value / maxVal) * 100));
          const isActive = activeIdx === idx;
          return (
            <button
              key={d.label}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(isActive ? null : idx)}
              className="w-full flex items-center gap-3 text-left group cursor-pointer focus:outline-none"
            >
              <span className="w-20 shrink-0 text-xs text-slate-700 truncate">
                {d.label}
              </span>
              <div className="flex-1 h-5 bg-slate-100 rounded-md overflow-hidden">
                <div
                  style={{ width: `${widthPct}%` }}
                  className={`h-full rounded-md transition-colors ${
                    isActive
                      ? "bg-[#003875]"
                      : "bg-[#004A98] group-hover:bg-[#1D6FD8]"
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DonutChartCard({
  title,
  data,
}: {
  title: string;
  data: ChartDatum[];
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return <EmptyChart title={title} reason="집계 가능한 데이터가 없습니다." />;
  }

  const total = data.reduce((sum, d) => sum + d.value, 0);
  const active = activeIdx !== null ? data[activeIdx] : null;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const segments = data.reduce<
    Array<{ d: ChartDatum; idx: number; dash: number; offset: number }>
  >((acc, d, idx) => {
    const prevCumulative = acc.length > 0 ? acc[acc.length - 1].offset / -circumference + acc[acc.length - 1].dash / circumference : 0;
    const fraction = d.value / total;
    acc.push({
      d,
      idx,
      dash: fraction * circumference,
      offset: -prevCumulative * circumference,
    });
    return acc;
  }, []);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {active && (
          <div className="rounded-lg bg-slate-900 text-white px-2.5 py-1 text-xs shrink-0">
            <span className="font-medium">{active.label}: </span>
            <span className="font-bold">
              {active.value.toLocaleString()}
              {active.unit} ({((active.value / total) * 100).toFixed(1)}%)
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6 flex-1">
        <div className="relative w-36 h-36 shrink-0">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            {segments.map(({ d, idx, dash, offset }) => {
              const isActive = activeIdx === idx;
              return (
                <circle
                  key={d.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke={COLORS[idx % COLORS.length]}
                  strokeWidth={isActive ? 22 : 18}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  onClick={() => setActiveIdx(isActive ? null : idx)}
                  className="cursor-pointer transition-all"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xs text-slate-400">합계</span>
            <span className="text-base font-bold text-slate-900">
              {total.toLocaleString()}
            </span>
          </div>
        </div>

        <ul className="flex-1 w-full space-y-1.5 max-h-44 overflow-y-auto">
          {data.map((d, idx) => {
            const isActive = activeIdx === idx;
            return (
              <li key={d.label}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  onClick={() => setActiveIdx(isActive ? null : idx)}
                  className={`w-full flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer ${
                    isActive ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                  />
                  <span className="truncate text-slate-700">{d.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function DashboardCharts({ courses }: { courses: CourseRow[] }) {
  const {
    categoryCounts,
    categoryAvgEnrolled,
    methodDist,
    creditDist,
    topProfessors,
    dayCounts,
    timeCounts,
  } = useMemo(() => {
    const catCountMap = new Map<string, number>();
    const catEnrollMap = new Map<string, { sum: number; count: number }>();
    const methodMap = new Map<string, number>();
    const creditMap = new Map<string, number>();
    const profMap = new Map<string, number>();
    const dayMap = new Map<string, number>();
    const timeMap = new Map<string, number>();

    for (const c of courses) {
      const cat = c.이수구분?.trim();
      if (cat) {
        catCountMap.set(cat, (catCountMap.get(cat) ?? 0) + 1);
        if (typeof c.수강 === "number") {
          const prev = catEnrollMap.get(cat) ?? { sum: 0, count: 0 };
          catEnrollMap.set(cat, { sum: prev.sum + c.수강, count: prev.count + 1 });
        }
      }

      const method = c.수업유형?.trim();
      if (method) {
        methodMap.set(method, (methodMap.get(method) ?? 0) + 1);
      }

      if (typeof c.학점 === "number") {
        const key = `${c.학점}학점`;
        creditMap.set(key, (creditMap.get(key) ?? 0) + 1);
      }

      const prof = c.담당교수?.trim();
      if (prof) {
        profMap.set(prof, (profMap.get(prof) ?? 0) + 1);
      }

      for (const day of extractDays(c)) {
        dayMap.set(day, (dayMap.get(day) ?? 0) + 1);
      }

      for (const t of extractStartTimes(c)) {
        timeMap.set(t, (timeMap.get(t) ?? 0) + 1);
      }
    }

    const categoryCounts: ChartDatum[] = Array.from(catCountMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, unit: "개" }));

    const categoryAvgEnrolled: ChartDatum[] = Array.from(catEnrollMap.entries())
      .map(([label, { sum, count }]) => ({
        label,
        value: Math.round((sum / count) * 10) / 10,
        unit: "명",
      }))
      .sort((a, b) => b.value - a.value);

    const methodDist: ChartDatum[] = Array.from(methodMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, unit: "개" }));

    const creditDist: ChartDatum[] = Array.from(creditMap.entries())
      .sort((a, b) => parseInt(a[0], 10) - parseInt(b[0], 10))
      .map(([label, value]) => ({ label, value, unit: "개" }));

    const topProfessors: ChartDatum[] = Array.from(profMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([label, value]) => ({ label, value, unit: "개" }));

    const dayCounts: ChartDatum[] = DAY_ORDER.filter((d) => dayMap.has(d)).map(
      (d) => ({
        label: d,
        value: dayMap.get(d)!,
        unit: "개",
      })
    );

    const timeCounts: ChartDatum[] = Array.from(timeMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, value]) => ({ label, value, unit: "개" }));

    return {
      categoryCounts,
      categoryAvgEnrolled,
      methodDist,
      creditDist,
      topProfessors,
      dayCounts,
      timeCounts,
    };
  }, [courses]);

  return (
    <div className="space-y-8">
      {/* 강좌 구성 */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">강좌 구성</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <BarChartCard title="1. 이수구분별 강좌 수" data={categoryCounts} />
          <BarChartCard
            title="2. 이수구분별 평균 수강인원"
            data={categoryAvgEnrolled}
            formatValue={(v) => v.toFixed(1)}
          />
          <DonutChartCard title="3. 수업방법 유형 분포" data={methodDist} />
          <DonutChartCard title="4. 학점 구성 비율" data={creditDist} />
        </div>
      </section>

      {/* 교수·시간표 */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">교수 · 시간표</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <HorizontalBarChartCard
            title="5. 담당 교수별 강좌 수 TOP 8"
            data={topProfessors}
          />
          <BarChartCard
            title="6. 요일별 수업 강좌 수"
            subtitle="한 분반이 여러 요일에 개설될 수 있어 합계는 총 강좌 수와 다를 수 있습니다."
            data={dayCounts}
          />
          <div className="lg:col-span-2">
            <BarChartCard
              title="7. 수업 시간별 강좌 수"
              subtitle="시작 시각 기준 정렬 · 한 분반이 여러 시간대에 개설될 수 있어 합계는 총 강좌 수와 다를 수 있습니다."
              data={timeCounts}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
