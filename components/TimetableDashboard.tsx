"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import DashboardCharts from "./DashboardCharts";
import CourseAnalysisAndTable from "./CourseAnalysisAndTable";

export interface CourseRow {
  순번: number;
  학기: string | null;
  "대학(원)": string | null;
  "학과(부)": string | null;
  학년: string | null;
  이수구분: string | null;
  이수영역: string | null;
  학수번호: string | null;
  교과목명: string | null;
  "교과목명(영문)": string | null;
  담당교수: string | null;
  소속: string | null;
  강의실: string | null;
  "시간표(교시)": string | null;
  "시간표(시간)": string | null;
  교시유형: string | null;
  학점: number | null;
  시수: number | null;
  정원: number | null;
  수강: number | null;
  수업구분: string | null;
  수업유형: string | null;
  원어강의: string | null;
}

interface TimetableDashboardProps {
  courses: CourseRow[];
  fetchError: string | null;
}

interface CollegeGroup {
  college: string;
  departments: string[];
}

const COLLEGE_ORDER = [
  "인문",
  "자연대",
  "정보기술",
  "자연과학",
  "생명과학기술",
  "경영",
  "글로벌정경",
  "사회과학",
  "도시과학",
  "예술",
  "사범",
  "단과대구분없음",
  "단과대구분없음(법학)",
  "융합자유전공대학",
];

function getCollegeRank(name: string): number {
  if (name.includes("교양")) return -1;
  if (name === "단과대구분없음") return COLLEGE_ORDER.indexOf("단과대구분없음");
  if (name === "단과대구분없음(법학)") return COLLEGE_ORDER.indexOf("단과대구분없음(법학)");
  const idx = COLLEGE_ORDER.findIndex(
    (key) => key !== "단과대구분없음" && key !== "단과대구분없음(법학)" && name.startsWith(key)
  );
  return idx === -1 ? COLLEGE_ORDER.length : idx;
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold text-slate-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function FormattedAnalysis({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith("### ")) {
          return (
            <h3 key={idx} className="text-sm font-bold text-[#004A98] pt-2 first:pt-0">
              {renderInlineBold(trimmed.slice(4))}
            </h3>
          );
        }
        if (trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
          const content = trimmed.replace(/^#+\s+/, "");
          return (
            <h2 key={idx} className="text-base font-bold text-slate-900 pt-2 first:pt-0">
              {renderInlineBold(content)}
            </h2>
          );
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[#004A98] mt-1.5 w-1.5 h-1.5 rounded-full bg-[#004A98] shrink-0" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

const LIBERAL_CATEGORIES = ["기초교양", "핵심교양", "심화교양"];

export default function TimetableDashboard({
  courses,
  fetchError,
}: TimetableDashboardProps) {
  const [selectedCollege, setSelectedCollege] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiTargetScope, setAiTargetScope] = useState<string | null>(null);

  const collegeGroups = useMemo<CollegeGroup[]>(() => {
    const map = new Map<string, Set<string>>();
    for (const c of courses) {
      const col = c["대학(원)"];
      const dept = c["학과(부)"];
      if (!col) continue;
      if (!map.has(col)) map.set(col, new Set());
      if (dept) map.get(col)!.add(dept);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => {
        const rankA = getCollegeRank(a);
        const rankB = getCollegeRank(b);
        if (rankA !== rankB) return rankA - rankB;
        return a.localeCompare(b, "ko");
      })
      .map(([college, depts]) => ({
        college,
        departments: college.includes("교양")
          ? LIBERAL_CATEGORIES
          : Array.from(depts).sort((a, b) => a.localeCompare(b, "ko")),
      }));
  }, [courses]);

  const filteredCollegeGroups = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return collegeGroups;
    return collegeGroups
      .map((group) => {
        if (group.college.toLowerCase().includes(q)) return group;
        const matchedDepts = group.departments.filter((d) =>
          d.toLowerCase().includes(q)
        );
        if (matchedDepts.length > 0) {
          return { college: group.college, departments: matchedDepts };
        }
        return null;
      })
      .filter((g): g is CollegeGroup => g !== null);
  }, [collegeGroups, sidebarSearch]);

  const scopedCourses = useMemo(() => {
    const filtered = courses.filter((c) => {
      if (selectedCollege !== null && c["대학(원)"] !== selectedCollege) {
        return false;
      }
      if (selectedDepartment !== null) {
        if (selectedCollege?.includes("교양")) {
          if (
            c.이수구분 !== selectedDepartment &&
            c.이수영역 !== selectedDepartment
          ) {
            return false;
          }
        } else if (c["학과(부)"] !== selectedDepartment) {
          return false;
        }
      }
      return true;
    });

    // 중복 분반 제거 (기본키 순번 기준)
    const seen = new Set<number>();
    const unique: CourseRow[] = [];
    for (const row of filtered) {
      if (!seen.has(row.순번)) {
        seen.add(row.순번);
        unique.push(row);
      }
    }
    return unique;
  }, [courses, selectedCollege, selectedDepartment]);

  const metrics = useMemo(() => {
    const totalSections = scopedCourses.length;

    let enrolledSum = 0;
    let enrolledValidCount = 0;

    let rateSum = 0;
    let rateValidCount = 0;

    let foreignCount = 0;
    let foreignValidCount = 0;

    for (const c of scopedCourses) {
      if (typeof c.수강 === "number") {
        enrolledSum += c.수강;
        enrolledValidCount++;
      }

      if (typeof c.수강 === "number" && typeof c.정원 === "number" && c.정원 > 0) {
        rateSum += c.수강 / c.정원;
        rateValidCount++;
      }

      if (c.원어강의 !== null && c.원어강의.trim() !== "") {
        foreignValidCount++;
        if (c.원어강의.trim() === "Y") {
          foreignCount++;
        }
      }
    }

    const avgFillRate =
      rateValidCount > 0 ? (rateSum / rateValidCount) * 100 : null;
    const foreignRatio =
      foreignValidCount > 0 ? (foreignCount / foreignValidCount) * 100 : null;

    return {
      totalSections,
      enrolledSum: enrolledValidCount > 0 ? enrolledSum : null,
      enrolledValidCount,
      avgFillRate,
      rateValidCount,
      foreignRatio,
      foreignCount,
      foreignValidCount,
    };
  }, [scopedCourses]);

  function selectAll() {
    setSelectedCollege(null);
    setSelectedDepartment(null);
    setMobileMenuOpen(false);
  }

  function selectCollege(college: string) {
    setSelectedCollege(college);
    setSelectedDepartment(null);
    setMobileMenuOpen(false);
  }

  function selectDepartment(college: string, department: string) {
    setSelectedCollege(college);
    setSelectedDepartment(department);
    setMobileMenuOpen(false);
  }

  async function handleAnalyze() {
    if (aiLoading) return;
    setAiOpen(true);
    setAiLoading(true);
    setAiText("");
    setAiError(null);

    const scopeName = selectedDepartment
      ? `전체 > ${selectedCollege} > ${selectedDepartment}`
      : selectedCollege
        ? `전체 > ${selectedCollege}`
        : "전체 (2026-2학기 전체 강의)";
    setAiTargetScope(scopeName);

    const catMap = new Map<string, number>();
    const methodMap = new Map<string, number>();
    const creditMap = new Map<string, number>();
    const dayMap = new Map<string, number>();
    const timeMap = new Map<string, number>();

    for (const c of scopedCourses) {
      if (c.이수구분?.trim()) catMap.set(c.이수구분.trim(), (catMap.get(c.이수구분.trim()) ?? 0) + 1);
      if (c.수업유형?.trim()) methodMap.set(c.수업유형.trim(), (methodMap.get(c.수업유형.trim()) ?? 0) + 1);
      if (typeof c.학점 === "number") creditMap.set(`${c.학점}학점`, (creditMap.get(`${c.학점}학점`) ?? 0) + 1);
      const src = c["시간표(시간)"] || c["시간표(교시)"] || "";
      const dayMatches = new Set((src.match(/(월|화|수|목|금|토|일)\(/g) ?? []).map((m) => m[0]));
      for (const d of dayMatches) dayMap.set(d, (dayMap.get(d) ?? 0) + 1);
      const timeMatches = new Set((src.match(/\b(\d{2}:\d{2})~/g) ?? []).map((m) => m.slice(0, 5)));
      for (const t of timeMatches) timeMap.set(t, (timeMap.get(t) ?? 0) + 1);
    }

    const breakdown = {
      categories: Object.fromEntries(catMap),
      methods: Object.fromEntries(methodMap),
      credits: Object.fromEntries(creditMap),
      days: Object.fromEntries(dayMap),
      times: Object.fromEntries(timeMap),
    };

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopeName, metrics, breakdown }),
      });
      if (!res.ok || !res.body) {
        throw new Error(`분석 요청 실패 (HTTP ${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setAiText((prev) => prev + decoder.decode(value, { stream: true }));
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI 분석 중 오류가 발생했습니다.");
    } finally {
      setAiLoading(false);
    }
  }

  function handleDownloadMarkdown() {
    if (aiLoading || aiError || !aiText.trim() || !aiTargetScope) return;

    const now = new Date();
    const kstParts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(now); // "YYYY-MM-DD HH:mm:ss"
    const dateStr = kstParts.slice(0, 10);

    const safeScope = aiTargetScope
      .replace(/\s*>\s*/g, "_")
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, "_");

    const mdContent = [
      "# 인천대학교 2026-2학기 AI 강의 분석",
      "",
      `- **분석 대상**: ${aiTargetScope}`,
      `- **생성 일시 (KST)**: ${kstParts}`,
      "",
      "---",
      "",
      aiText,
    ].join("\n");

    const blob = new Blob(["\uFEFF" + mdContent], {
      type: "text/markdown;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `INU_2026-2_AI강의분석_${safeScope}_${dateStr}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const sidebarContent = (
    <nav className="p-4 space-y-4" aria-label="대학 및 학과 메뉴">
      <div className="flex items-center gap-3 px-2 pb-3 border-b border-slate-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/INU.png"
          alt="인천대학교 로고"
          className="w-10 h-10 rounded-lg object-cover shrink-0"
        />
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900 truncate">인천대학교</p>
          <p className="text-[11px] text-slate-500 truncate">2026-2학기 교과목</p>
        </div>
      </div>

      <div className="px-1">
        <input
          type="text"
          value={sidebarSearch}
          onChange={(e) => setSidebarSearch(e.target.value)}
          placeholder="대학 · 학과 검색..."
          className="w-full rounded-xl border border-[#E4EBF5] bg-[#F8FAFD] px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
        />
      </div>

      <button
        type="button"
        onClick={selectAll}
        className={`w-full text-left px-3 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
          selectedCollege === null
            ? "bg-[#E8F1FC] text-[#004A98]"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        전체
      </button>

      {filteredCollegeGroups.length === 0 ? (
        <p className="px-3 text-xs text-slate-400">
          표시할 대학·학과 목록이 없습니다.
        </p>
      ) : (
        <div className="space-y-4">
          {filteredCollegeGroups.map(({ college, departments }) => {
            const isCollegeSelected =
              selectedCollege === college && selectedDepartment === null;
            return (
              <div key={college} className="space-y-1">
                <button
                  type="button"
                  onClick={() => selectCollege(college)}
                  className={`w-full text-left px-3 py-1.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isCollegeSelected
                      ? "bg-[#E8F1FC] text-[#004A98]"
                      : "text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {college}
                </button>
                <ul className="pl-3 space-y-0.5 border-l border-[#E4EBF5] ml-3">
                  {departments.map((dept) => {
                    const isDeptSelected =
                      selectedCollege === college && selectedDepartment === dept;
                    return (
                      <li key={dept}>
                        <button
                          type="button"
                          onClick={() => selectDepartment(college, dept)}
                          className={`w-full text-left px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                            isDeptSelected
                              ? "bg-[#E8F1FC] text-[#004A98] font-semibold"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          }`}
                        >
                          {dept}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      {/* Top Header */}
      <header className="bg-white border-b border-[#E4EBF5] sticky top-0 z-20">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex items-center justify-center rounded-xl border border-[#E4EBF5] bg-white p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="전체 메뉴 열기"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/INU.png"
              alt="인천대학교 로고"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              인천대학교 2026-2학기 전체 교과목 대시보드
            </h1>
          </div>
          <span className="hidden sm:inline-flex items-center rounded-full bg-[#E8F1FC] px-3 py-1 text-xs font-semibold text-[#004A98] shrink-0">
            2026학년도 2학기
          </span>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 bg-white border-r border-slate-200 overflow-y-auto max-h-[calc(100vh-4rem)] sticky top-16">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl overflow-y-auto z-50">
              <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200">
                <span className="text-sm font-bold text-slate-900">대학 · 학과 메뉴</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="메뉴 닫기"
                >
                  ✕
                </button>
              </div>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-6">
          {/* Breadcrumb + AI Analyze Button */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="현재 위치" className="flex items-center flex-wrap gap-1.5 text-sm">
              <button
                type="button"
                onClick={selectAll}
                className={`cursor-pointer ${
                  selectedCollege === null
                    ? "font-semibold text-slate-900"
                    : "text-slate-500 hover:text-indigo-600"
                }`}
              >
                전체
              </button>

              {selectedCollege && (
                <>
                  <span className="text-slate-400">&gt;</span>
                  <button
                    type="button"
                    onClick={() => selectCollege(selectedCollege)}
                    className={`cursor-pointer ${
                      selectedDepartment === null
                        ? "font-semibold text-slate-900"
                        : "text-slate-500 hover:text-indigo-600"
                    }`}
                  >
                    {selectedCollege}
                  </button>
                </>
              )}

              {selectedDepartment && (
                <>
                  <span className="text-slate-400">&gt;</span>
                  <span className="font-semibold text-slate-900">
                    {selectedDepartment}
                  </span>
                </>
              )}
            </nav>

            <div className="flex items-center gap-2">
              <Link
                href="/timetable"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#004A98] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#004A98] shadow-sm hover:bg-[#E8F1FC] transition-colors"
              >
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                시간표 계획
              </Link>

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={aiLoading || scopedCourses.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#004A98] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#003875] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2C12.3 7.3 16.7 11.7 22 12C16.7 12.3 12.3 16.7 12 22C11.7 16.7 7.3 12.3 2 12C7.3 11.7 11.7 7.3 12 2Z" />
                </svg>
                {aiLoading ? "분석 중…" : "AI 강의 분석"}
              </button>
            </div>
          </div>

          {aiOpen && (
            <section className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E4EBF5] bg-[#F8FAFD] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <svg
                    className="w-4 h-4 text-[#004A98] shrink-0"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2C12.3 7.3 16.7 11.7 22 12C16.7 12.3 12.3 16.7 12 22C11.7 16.7 7.3 12.3 2 12C7.3 11.7 11.7 7.3 12 2Z" />
                  </svg>
                  <h2 className="text-sm font-bold text-slate-900 truncate">
                    AI 강의 분석 결과 — {aiTargetScope}
                  </h2>
                  <span className="inline-flex items-center rounded-full bg-[#E8F1FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#004A98] shrink-0">
                    Gemini 3.1 Flash-Lite
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!aiLoading && !aiError && aiText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      className="rounded-lg border border-[#004A98] bg-white px-2.5 py-1 text-xs font-semibold text-[#004A98] hover:bg-[#E8F1FC] transition-colors cursor-pointer"
                    >
                      Markdown 다운로드 (.md)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAiOpen(false)}
                    className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/60 cursor-pointer"
                  >
                    닫기
                  </button>
                </div>
              </div>
              <div className="p-5">
                {aiError ? (
                  <p className="text-sm text-red-600">{aiError}</p>
                ) : aiText ? (
                  <FormattedAnalysis text={aiText} />
                ) : aiLoading ? (
                  <p className="text-sm text-slate-400">강좌 데이터를 분석하고 있습니다…</p>
                ) : null}
              </div>
            </section>
          )}

          {fetchError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
              <p className="font-semibold">조회 오류</p>
              <p className="mt-1">{fetchError}</p>
            </div>
          ) : scopedCourses.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-base font-semibold text-slate-800">조회 결과 없음</p>
              <p className="mt-1 text-sm text-slate-500">
                선택한 범위에 해당하는 교과목 분반이 없습니다.
              </p>
            </div>
          ) : (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. 총 강좌 수 */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs font-medium text-slate-500">총 강좌 수</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {metrics.totalSections.toLocaleString()}
                  <span className="text-sm font-normal text-slate-500 ml-1">개</span>
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  중복 제거 분반 수 기준
                </p>
              </div>

              {/* 2. 총 수강인원 */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs font-medium text-slate-500">총 수강인원</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {metrics.enrolledSum !== null ? (
                    <>
                      {metrics.enrolledSum.toLocaleString()}
                      <span className="text-sm font-normal text-slate-500 ml-1">명</span>
                    </>
                  ) : (
                    <span className="text-lg font-semibold text-slate-400">데이터 없음</span>
                  )}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  분반별 수강인원 합계 (고유 학생 수 아님)
                  {metrics.enrolledValidCount < metrics.totalSections && (
                    <span className="block text-amber-600 mt-0.5">
                      집계 대상: {metrics.enrolledValidCount.toLocaleString()} /{" "}
                      {metrics.totalSections.toLocaleString()}개 분반
                    </span>
                  )}
                </p>
              </div>

              {/* 3. 평균 수강률 */}
              <div className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5">
                <p className="text-xs font-medium text-slate-500">평균 수강률</p>
                <p className="mt-2 text-2xl font-bold text-[#004A98]">
                  {metrics.avgFillRate !== null ? (
                    `${metrics.avgFillRate.toFixed(1)}%`
                  ) : (
                    <span className="text-lg font-semibold text-slate-400">데이터 없음</span>
                  )}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  정원 0 초과 분반의 수강인원÷정원 평균
                  {metrics.rateValidCount < metrics.totalSections && (
                    <span className="block text-amber-600 mt-0.5">
                      집계 대상: {metrics.rateValidCount.toLocaleString()} /{" "}
                      {metrics.totalSections.toLocaleString()}개 분반
                    </span>
                  )}
                </p>
              </div>

              {/* 4. 원어 강의 비율 */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <p className="text-xs font-medium text-slate-500">원어 강의 비율</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {metrics.foreignRatio !== null ? (
                    `${metrics.foreignRatio.toFixed(1)}%`
                  ) : (
                    <span className="text-lg font-semibold text-slate-400">데이터 없음</span>
                  )}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  원어강의 {metrics.foreignCount.toLocaleString()}개 분반
                  {metrics.foreignValidCount < metrics.totalSections && (
                    <span className="block text-amber-600 mt-0.5">
                      집계 대상: {metrics.foreignValidCount.toLocaleString()} /{" "}
                      {metrics.totalSections.toLocaleString()}개 분반
                    </span>
                  )}
                </p>
              </div>
            </section>
          )}

          {!fetchError && scopedCourses.length > 0 && (
            <>
              <DashboardCharts courses={scopedCourses} />
              <CourseAnalysisAndTable
                scopedCourses={scopedCourses}
                selectedCollege={selectedCollege}
                selectedDepartment={selectedDepartment}
                collegeOrder={COLLEGE_ORDER}
              />
            </>
          )}

          <footer className="mt-10 border-t border-slate-200 pt-6 pb-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>제작자: 설유환</span>
            <div className="flex items-center gap-4">
              <a
                href="https://www.inu.ac.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-indigo-600 transition-colors"
              >
                인천대학교 홈페이지
              </a>
              <a
                href="https://portal.inu.ac.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-indigo-600 transition-colors"
              >
                INU 포털
              </a>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
