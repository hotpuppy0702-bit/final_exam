"use client";

import { useMemo, useState } from "react";
import type { CourseRow } from "./TimetableDashboard";

export interface TimeSlot {
  day: string;
  startMin: number;
  endMin: number;
}

export const PASTEL_PALETTE = [
  "bg-sky-100/95 border-sky-300 text-sky-950",
  "bg-emerald-100/95 border-emerald-300 text-emerald-950",
  "bg-amber-100/95 border-amber-300 text-amber-950",
  "bg-rose-100/95 border-rose-300 text-rose-950",
  "bg-violet-100/95 border-violet-300 text-violet-950",
  "bg-teal-100/95 border-teal-300 text-teal-950",
  "bg-orange-100/95 border-orange-300 text-orange-950",
  "bg-indigo-100/95 border-indigo-300 text-indigo-950",
];

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function parseTimeSlots(row: CourseRow): TimeSlot[] {
  const src = row["시간표(시간)"] || "";
  if (!src.trim()) return [];

  const slots: TimeSlot[] = [];
  // Match day followed by one or more (HH:MM~HH:MM) groups
  const dayRegex = /(월|화|수|목|금|토|일)((?:\(\d{2}:\d{2}~\d{2}:\d{2}\))+)/g;
  let match: RegExpExecArray | null;
  while ((match = dayRegex.exec(src)) !== null) {
    const day = match[1];
    const timesPart = match[2];
    const timeRegex = /\((\d{2}:\d{2})~(\d{2}:\d{2})\)/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = timeRegex.exec(timesPart)) !== null) {
      const startMin = toMinutes(tMatch[1]);
      const endMin = toMinutes(tMatch[2]);
      if (endMin > startMin) {
        slots.push({ day, startMin, endMin });
      }
    }
  }
  return slots;
}

const BASE_DAYS = ["월", "화", "수", "목", "금"];
const HOUR_HEIGHT = 64; // px per 60 minutes

export default function WeeklyTimetable({
  selectedCourses,
  previewCourse,
  previewHasConflict = false,
  onRemoveCourse,
}: {
  selectedCourses: CourseRow[];
  previewCourse: CourseRow | null;
  previewHasConflict?: boolean;
  onRemoveCourse: (id: number) => void;
}) {
  const [activeCourse, setActiveCourse] = useState<CourseRow | null>(null);

  const { days, startHour, endHour, scheduledItems, unscheduledCourses } =
    useMemo(() => {
      const allToShow = [...selectedCourses];
      const hasWeekend = { 토: false, 일: false };
      let minMin = 9 * 60;
      let maxMin = 18 * 60;

      const scheduledItems: Array<{
        course: CourseRow;
        slots: TimeSlot[];
        colorClass: string;
        isPreview: boolean;
      }> = [];
      const unscheduledCourses: CourseRow[] = [];

      allToShow.forEach((course, idx) => {
        const slots = parseTimeSlots(course);
        if (slots.length === 0) {
          unscheduledCourses.push(course);
        } else {
          for (const s of slots) {
            if (s.day === "토") hasWeekend.토 = true;
            if (s.day === "일") hasWeekend.일 = true;
            if (s.startMin < minMin) minMin = s.startMin;
            if (s.endMin > maxMin) maxMin = s.endMin;
          }
          scheduledItems.push({
            course,
            slots,
            colorClass: PASTEL_PALETTE[idx % PASTEL_PALETTE.length],
            isPreview: false,
          });
        }
      });

      if (
        previewCourse &&
        !selectedCourses.some((c) => c.순번 === previewCourse.순번)
      ) {
        const pSlots = parseTimeSlots(previewCourse);
        if (pSlots.length > 0) {
          for (const s of pSlots) {
            if (s.day === "토") hasWeekend.토 = true;
            if (s.day === "일") hasWeekend.일 = true;
            if (s.startMin < minMin) minMin = s.startMin;
            if (s.endMin > maxMin) maxMin = s.endMin;
          }
          scheduledItems.push({
            course: previewCourse,
            slots: pSlots,
            colorClass: previewHasConflict
              ? "bg-red-100/85 border-red-400 text-red-900"
              : "bg-[#E8F1FC]/85 border-[#004A98] text-[#004A98]",
            isPreview: true,
          });
        }
      }

      const days = [...BASE_DAYS];
      if (hasWeekend.토) days.push("토");
      if (hasWeekend.일) days.push("일");

      const startHour = Math.floor(minMin / 60);
      const endHour = Math.ceil(maxMin / 60);

      return { days, startHour, endHour, scheduledItems, unscheduledCourses };
    }, [selectedCourses, previewCourse, previewHasConflict]);

  const hours = Array.from(
    { length: Math.max(1, endHour - startHour) },
    (_, i) => startHour + i
  );
  const totalHeight = hours.length * HOUR_HEIGHT;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto border border-[#E4EBF5] rounded-xl bg-white">
        <div className="min-w-[420px]">
          {/* Day Header */}
          <div
            className="grid border-b border-[#E4EBF5] bg-[#F8FAFD] text-xs font-semibold text-slate-600"
            style={{
              gridTemplateColumns: `48px repeat(${days.length}, minmax(0, 1fr))`,
            }}
          >
            <div className="py-2 text-center border-r border-[#E4EBF5]" />
            {days.map((d) => (
              <div
                key={d}
                className="py-2 text-center border-r last:border-r-0 border-[#E4EBF5]"
              >
                {d}
              </div>
            ))}
          </div>

          {/* Grid Body */}
          <div
            className="grid relative"
            style={{
              gridTemplateColumns: `48px repeat(${days.length}, minmax(0, 1fr))`,
              height: `${totalHeight}px`,
            }}
          >
            {/* Time Labels */}
            <div className="border-r border-[#E4EBF5] relative bg-[#F8FAFD]">
              {hours.map((h, i) => (
                <div
                  key={h}
                  style={{ top: `${i * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                  className="absolute inset-x-0 border-b border-slate-100 pr-1.5 pt-0.5 text-right text-[10px] text-slate-400"
                >
                  {String(h).padStart(2, "0")}:00
                </div>
              ))}
            </div>

            {/* Day Columns */}
            {days.map((day) => (
              <div
                key={day}
                className="relative border-r last:border-r-0 border-[#E4EBF5]"
              >
                {hours.map((h, i) => (
                  <div
                    key={h}
                    style={{ top: `${i * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                    className="absolute inset-x-0 border-b border-slate-100 pointer-events-none"
                  />
                ))}

                {scheduledItems.flatMap(({ course, slots, colorClass, isPreview }) =>
                  slots
                    .filter((s) => s.day === day)
                    .map((s, sIdx) => {
                      const top = ((s.startMin - startHour * 60) / 60) * HOUR_HEIGHT;
                      const height = Math.max(
                        20,
                        ((s.endMin - s.startMin) / 60) * HOUR_HEIGHT
                      );
                      return (
                        <button
                          key={`${course.순번}-${day}-${sIdx}-${isPreview ? "p" : "s"}`}
                          type="button"
                          onClick={() => {
                            if (!isPreview) setActiveCourse(course);
                          }}
                          style={{ top: `${top}px`, height: `${height}px` }}
                          className={`absolute inset-x-0.5 rounded-lg border px-1.5 py-1 text-left overflow-hidden transition-all ${colorClass} ${
                            isPreview
                              ? "opacity-65 border-dashed pointer-events-none z-20"
                              : "hover:brightness-95 cursor-pointer z-10"
                          }`}
                        >
                          <div className="text-[11px] font-bold leading-tight truncate">
                            {course.교과목명}
                          </div>
                          {height >= 34 && (
                            <div className="text-[10px] opacity-80 truncate">
                              {course.담당교수 || "-"}
                            </div>
                          )}
                          {height >= 48 && course.강의실 && (
                            <div className="text-[9px] opacity-70 truncate">
                              {course.강의실}
                            </div>
                          )}
                        </button>
                      );
                    })
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Block Detail */}
      {activeCourse && (
        <div className="rounded-xl border border-[#004A98]/30 bg-[#F8FAFD] p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-900 text-sm">
              {activeCourse.교과목명} ({activeCourse.학수번호})
            </span>
            <button
              type="button"
              onClick={() => setActiveCourse(null)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <p className="text-slate-600">
            담당교수: {activeCourse.담당교수 || "-"} · {activeCourse.학점 ?? 0}학점 ·{" "}
            {activeCourse.이수구분}
          </p>
          <p className="text-slate-500">
            {activeCourse["시간표(시간)"] || activeCourse["시간표(교시)"]}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                onRemoveCourse(activeCourse.순번);
                setActiveCourse(null);
              }}
              className="rounded-lg bg-red-50 border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
            >
              시간표에서 삭제
            </button>
          </div>
        </div>
      )}

      {/* Unscheduled / Online / TBA */}
      {unscheduledCourses.length > 0 && (
        <div className="rounded-xl border border-[#E4EBF5] bg-[#F8FAFD] p-3 space-y-2">
          <p className="text-xs font-semibold text-slate-700">
            시간표 미배정 강좌 (온라인 · 시간 미정)
          </p>
          <div className="space-y-1.5">
            {unscheduledCourses.map((c) => (
              <div
                key={c.순번}
                className="flex items-center justify-between gap-2 bg-white rounded-lg border border-[#E4EBF5] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900">{c.교과목명}</span>
                  <span className="text-slate-400 ml-1.5">
                    ({c.수업유형 || "시간 미정"})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveCourse(c.순번)}
                  className="text-red-600 hover:text-red-700 font-medium shrink-0 cursor-pointer"
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
