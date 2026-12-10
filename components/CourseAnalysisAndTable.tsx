"use client";

import { useMemo, useState } from "react";
import type { CourseRow } from "./TimetableDashboard";

interface SummaryRow {
  name: string;
  totalSections: number;
  enrolledSum: number | null;
  avgFillRate: number | null;
  foreignRatio: number | null;
}

function computeSummary(name: string, rows: CourseRow[]): SummaryRow {
  let enrolledSum = 0;
  let enrolledValid = 0;
  let rateSum = 0;
  let rateValid = 0;
  let foreignCount = 0;
  let foreignValid = 0;

  for (const c of rows) {
    if (typeof c.수강 === "number") {
      enrolledSum += c.수강;
      enrolledValid++;
    }
    if (typeof c.수강 === "number" && typeof c.정원 === "number" && c.정원 > 0) {
      rateSum += c.수강 / c.정원;
      rateValid++;
    }
    if (c.원어강의 !== null && c.원어강의.trim() !== "") {
      foreignValid++;
      if (c.원어강의.trim() === "Y") foreignCount++;
    }
  }

  return {
    name,
    totalSections: rows.length,
    enrolledSum: enrolledValid > 0 ? enrolledSum : null,
    avgFillRate: rateValid > 0 ? (rateSum / rateValid) * 100 : null,
    foreignRatio: foreignValid > 0 ? (foreignCount / foreignValid) * 100 : null,
  };
}

const PAGE_SIZE = 20;

export default function CourseAnalysisAndTable({
  scopedCourses,
  selectedCollege,
  selectedDepartment,
  collegeOrder,
}: {
  scopedCourses: CourseRow[];
  selectedCollege: string | null;
  selectedDepartment: string | null;
  collegeOrder: string[];
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Reset page when scope changes
  const scopeKey = `${selectedCollege ?? "ALL"}::${selectedDepartment ?? "ALL"}`;
  const [prevScopeKey, setPrevScopeKey] = useState(scopeKey);
  if (scopeKey !== prevScopeKey) {
    setPrevScopeKey(scopeKey);
    setPage(1);
  }

  const summaryRows = useMemo<SummaryRow[]>(() => {
    if (selectedCollege === null) {
      const map = new Map<string, CourseRow[]>();
      for (const c of scopedCourses) {
        const col = c["대학(원)"] || "미분류";
        if (!map.has(col)) map.set(col, []);
        map.get(col)!.push(c);
      }
      return Array.from(map.entries())
        .sort(([a], [b]) => {
          const idxA = collegeOrder.findIndex((k) => a.startsWith(k));
          const idxB = collegeOrder.findIndex((k) => b.startsWith(k));
          const rA = idxA === -1 ? collegeOrder.length : idxA;
          const rB = idxB === -1 ? collegeOrder.length : idxB;
          return rA !== rB ? rA - rB : a.localeCompare(b, "ko");
        })
        .map(([col, rows]) => computeSummary(col, rows));
    }

    const label = selectedDepartment
      ? `${selectedCollege} · ${selectedDepartment}`
      : selectedCollege;
    return [computeSummary(label, scopedCourses)];
  }, [scopedCourses, selectedCollege, selectedDepartment, collegeOrder]);

  const searchedCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return scopedCourses;
    return scopedCourses.filter((c) => {
      const title = (c.교과목명 ?? "").toLowerCase();
      const prof = (c.담당교수 ?? "").toLowerCase();
      return title.includes(q) || prof.includes(q);
    });
  }, [scopedCourses, search]);

  const totalPages = Math.max(1, Math.ceil(searchedCourses.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCourses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return searchedCourses.slice(start, start + PAGE_SIZE);
  }, [searchedCourses, safePage]);

  return (
    <div className="space-y-8">
      {/* 1. 대학별 강좌 분석 요약 */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            대학별 강좌 분석 요약
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">구분</th>
                <th className="px-4 py-3 text-right font-semibold">총 강좌 수</th>
                <th className="px-4 py-3 text-right font-semibold">총 수강인원</th>
                <th className="px-4 py-3 text-right font-semibold">평균 수강률</th>
                <th className="px-4 py-3 text-right font-semibold">원어 강의 비율</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryRows.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                    {row.totalSections.toLocaleString()}개
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                    {row.enrolledSum !== null
                      ? `${row.enrolledSum.toLocaleString()}명`
                      : "데이터 없음"}
                  </td>
                  <td className="px-4 py-3 text-right text-indigo-600 font-medium whitespace-nowrap">
                    {row.avgFillRate !== null
                      ? `${row.avgFillRate.toFixed(1)}%`
                      : "데이터 없음"}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                    {row.foreignRatio !== null
                      ? `${row.foreignRatio.toFixed(1)}%`
                      : "데이터 없음"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. 상세 강좌 정보 */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">상세 강좌 정보</h2>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="강좌명 또는 담당 교수 검색..."
            className="w-full sm:w-72 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">학수번호</th>
                <th className="px-4 py-3 text-left font-semibold">교과목명</th>
                <th className="px-4 py-3 text-left font-semibold">이수구분</th>
                <th className="px-4 py-3 text-right font-semibold">학점</th>
                <th className="px-4 py-3 text-left font-semibold">담당교수</th>
                <th className="px-4 py-3 text-left font-semibold">수업유형</th>
                <th className="px-4 py-3 text-left font-semibold">요일·시간</th>
                <th className="px-4 py-3 text-right font-semibold">수강인원</th>
                <th className="px-4 py-3 text-right font-semibold">정원</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedCourses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    검색 조건에 맞는 강좌가 없습니다.
                  </td>
                </tr>
              ) : (
                pagedCourses.map((c) => (
                  <tr key={c.순번} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {c.학수번호 || "-"}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {c.교과목명 || "-"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {c.이수구분 || "-"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                      {c.학점 ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {c.담당교수 || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {c.수업유형 || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                      <div>{c["시간표(교시)"] || "-"}</div>
                      {c["시간표(시간)"] && (
                        <div className="text-slate-400 mt-0.5">{c["시간표(시간)"]}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-900 font-medium whitespace-nowrap">
                      {c.수강 ?? "-"}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap">
                      {c.정원 ?? "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 bg-slate-50 text-xs text-slate-600">
          <div>
            전체 {searchedCourses.length.toLocaleString()}건 중{" "}
            {searchedCourses.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, searchedCourses.length)}건 표시
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              이전
            </button>
            <span>
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              다음
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
