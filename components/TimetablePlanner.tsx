"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import type { CourseRow } from "./TimetableDashboard";
import WeeklyTimetable, { parseTimeSlots } from "./WeeklyTimetable";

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

const LIBERAL_CATEGORIES = ["기초교양", "핵심교양", "심화교양"];

function getCollegeRank(name: string): number {
  if (name.includes("교양")) return -1;
  if (name === "단과대구분없음") return COLLEGE_ORDER.indexOf("단과대구분없음");
  if (name === "단과대구분없음(법학)")
    return COLLEGE_ORDER.indexOf("단과대구분없음(법학)");
  const idx = COLLEGE_ORDER.findIndex(
    (key) =>
      key !== "단과대구분없음" &&
      key !== "단과대구분없음(법학)" &&
      name.startsWith(key)
  );
  return idx === -1 ? COLLEGE_ORDER.length : idx;
}

interface TimetablePlan {
  id: string;
  name: string;
  courseIds: number[];
  targetCredits: number;
  freeDays: string[];
  excludeMorning: boolean;
  morningCutoff: string;
  excludeNight: boolean;
  nightCutoff: string;
}

const STORAGE_KEY = "inu_timetable_plans_2026_2";

function createDefaultPlan(name = "시간표 1"): TimetablePlan {
  return {
    id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    courseIds: [],
    targetCredits: 18,
    freeDays: [],
    excludeMorning: false,
    morningCutoff: "10:00",
    excludeNight: false,
    nightCutoff: "18:00",
  };
}

interface CollegeGroup {
  college: string;
  departments: string[];
}

export default function TimetablePlanner({
  courses,
  fetchError,
}: {
  courses: CourseRow[];
  fetchError: string | null;
}) {
  const [selectedCollege, setSelectedCollege] = useState<string | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null);
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [courseSearch, setCourseSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [filterCredit, setFilterCredit] = useState("ALL");
  const [filterDay, setFilterDay] = useState("ALL");
  const [filterMethod, setFilterMethod] = useState("ALL");
  const [filterForeign, setFilterForeign] = useState("ALL");
  const [filterDelivery, setFilterDelivery] = useState("ALL");
  const [timeStartFilter, setTimeStartFilter] = useState("");
  const [timeEndFilter, setTimeEndFilter] = useState("");
  const [onlyWithSeats, setOnlyWithSeats] = useState(false);
  const [plans, setPlans] = useState<TimetablePlan[]>(() => [
    createDefaultPlan("시간표 1"),
  ]);
  const [activePlanId, setActivePlanId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);
  const [missingNotice, setMissingNotice] = useState<string | null>(null);

  const [freeDays, setFreeDays] = useState<string[]>([]);
  const [excludeMorning, setExcludeMorning] = useState(false);
  const [morningCutoff, setMorningCutoff] = useState("10:00");
  const [excludeNight, setExcludeNight] = useState(false);
  const [nightCutoff, setNightCutoff] = useState("18:00");
  const [targetCredits, setTargetCredits] = useState<number>(18);
  const [hideConflicts, setHideConflicts] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const [selectedCourses, setSelectedCourses] = useState<CourseRow[]>([]);
  const [previewCourse, setPreviewCourse] = useState<CourseRow | null>(null);
  const [exportingImage, setExportingImage] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const timetableExportRef = useRef<HTMLDivElement>(null);

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2500);
  }

  const courseById = useMemo(() => {
    const map = new Map<number, CourseRow>();
    for (const c of courses) map.set(c.순번, c);
    return map;
  }, [courses]);

  // Load from localStorage on client mount only (SSR-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          plans?: TimetablePlan[];
          activePlanId?: string;
        };
        if (Array.isArray(parsed.plans) && parsed.plans.length > 0) {
          let missingCount = 0;
          const cleanedPlans = parsed.plans.map((p) => {
            const validIds = (p.courseIds ?? []).filter((id) => {
              const exists = courseById.has(id);
              if (!exists) missingCount++;
              return exists;
            });
            return { ...p, courseIds: validIds };
          });
          if (missingCount > 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setMissingNotice(
              `저장된 시간표 중 원본 데이터에서 변경되거나 삭제된 강좌 ${missingCount}건이 제외되었습니다.`
            );
          }
          const targetId =
            cleanedPlans.find((p) => p.id === parsed.activePlanId)?.id ??
            cleanedPlans[0].id;
          const active = cleanedPlans.find((p) => p.id === targetId)!;
          setPlans(cleanedPlans);
          setActivePlanId(targetId);
          setSelectedCourses(
            active.courseIds
              .map((id) => courseById.get(id))
              .filter((c): c is CourseRow => Boolean(c))
          );
          setTargetCredits(active.targetCredits ?? 18);
          setFreeDays(active.freeDays ?? []);
          setExcludeMorning(Boolean(active.excludeMorning));
          setMorningCutoff(active.morningCutoff || "10:00");
          setExcludeNight(Boolean(active.excludeNight));
          setNightCutoff(active.nightCutoff || "18:00");
          setHydrated(true);
          return;
        }
      }
    } catch {
      // Ignore storage parse errors
    }
    const initial = createDefaultPlan("시간표 1");
    setPlans([initial]);
    setActivePlanId(initial.id);
    setHydrated(true);
  }, [courseById]);

  // Save plans to localStorage whenever plans or activePlanId changes
  useEffect(() => {
    if (!hydrated || !activePlanId) return;
    const currentIds = selectedCourses.map((c) => c.순번);
    const next = plans.map((p) =>
      p.id === activePlanId
        ? {
            ...p,
            courseIds: currentIds,
            targetCredits,
            freeDays,
            excludeMorning,
            morningCutoff,
            excludeNight,
            nightCutoff,
          }
        : p
    );
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ plans: next, activePlanId })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    hydrated,
    plans,
    activePlanId,
    selectedCourses,
    targetCredits,
    freeDays,
    excludeMorning,
    morningCutoff,
    excludeNight,
    nightCutoff,
  ]);

  function switchPlan(plan: TimetablePlan) {
    setActivePlanId(plan.id);
    setSelectedCourses(
      plan.courseIds
        .map((id) => courseById.get(id))
        .filter((c): c is CourseRow => Boolean(c))
    );
    setTargetCredits(plan.targetCredits ?? 18);
    setFreeDays(plan.freeDays ?? []);
    setExcludeMorning(Boolean(plan.excludeMorning));
    setMorningCutoff(plan.morningCutoff || "10:00");
    setExcludeNight(Boolean(plan.excludeNight));
    setNightCutoff(plan.nightCutoff || "18:00");
  }

  function handleCreatePlan() {
    const newPlan = createDefaultPlan(`시간표 ${plans.length + 1}`);
    setPlans((prev) => [...prev, newPlan]);
    switchPlan(newPlan);
  }

  function handleRenamePlan() {
    const active = plans.find((p) => p.id === activePlanId);
    if (!active) return;
    const nextName = window.prompt("새 시간표 이름을 입력하세요.", active.name);
    if (!nextName || !nextName.trim()) return;
    setPlans((prev) =>
      prev.map((p) =>
        p.id === activePlanId ? { ...p, name: nextName.trim() } : p
      )
    );
  }

  function handleDuplicatePlan() {
    const active = plans.find((p) => p.id === activePlanId);
    if (!active) return;
    const copy: TimetablePlan = {
      ...active,
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${active.name} (복사본)`,
    };
    setPlans((prev) => [...prev, copy]);
    switchPlan(copy);
  }

  function handleResetPlan() {
    if (!window.confirm("현재 시간표의 모든 강좌를 초기화하시겠습니까?")) return;
    setSelectedCourses([]);
  }

  function handleDeletePlan() {
    if (plans.length <= 1) return;
    const active = plans.find((p) => p.id === activePlanId);
    if (!window.confirm(`'${active?.name}' 시간표를 삭제하시겠습니까?`)) return;
    const remaining = plans.filter((p) => p.id !== activePlanId);
    setPlans(remaining);
    switchPlan(remaining[0]);
  }

  async function handleExportImage() {
    if (!timetableExportRef.current || exportingImage) return;
    setExportingImage(true);
    try {
      const activeName =
        plans.find((p) => p.id === activePlanId)?.name ?? "시간표";
      const safeName = activeName
        .replace(/[\\/:*?"<>|]/g, "")
        .replace(/\s+/g, "_");
      const dataUrl = await toPng(timetableExportRef.current, {
        backgroundColor: "#ffffff",
        pixelRatio: 2,
      });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `INU_2026-2_시간표_${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast("시간표 이미지가 저장되었습니다.");
    } catch {
      window.alert("시간표 이미지 저장 중 오류가 발생했습니다.");
    } finally {
      setExportingImage(false);
    }
  }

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
        const matched = group.departments.filter((d) =>
          d.toLowerCase().includes(q)
        );
        return matched.length > 0
          ? { college: group.college, departments: matched }
          : null;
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

  const filterOptions = useMemo(() => {
    const categories = new Set<string>();
    const credits = new Set<number>();
    const methods = new Set<string>();
    for (const c of scopedCourses) {
      if (c.이수구분) categories.add(c.이수구분);
      if (typeof c.학점 === "number") credits.add(c.학점);
      if (c.수업유형) methods.add(c.수업유형);
    }
    return {
      categories: Array.from(categories).sort((a, b) => a.localeCompare(b, "ko")),
      credits: Array.from(credits).sort((a, b) => a - b),
      methods: Array.from(methods).sort((a, b) => a.localeCompare(b, "ko")),
    };
  }, [scopedCourses]);

  function toMinOrNull(hhmm: string): number | null {
    if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  }

  const searchedCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    const minStart = toMinOrNull(timeStartFilter);
    const maxEnd = toMinOrNull(timeEndFilter);
    const morningMin = excludeMorning ? toMinOrNull(morningCutoff) : null;
    const nightMin = excludeNight ? toMinOrNull(nightCutoff) : null;

    return scopedCourses.filter((c) => {
      if (filterCategory !== "ALL" && c.이수구분 !== filterCategory) return false;
      if (filterCredit !== "ALL" && String(c.학점) !== filterCredit) return false;
      if (filterMethod !== "ALL" && c.수업유형 !== filterMethod) return false;
      if (filterForeign !== "ALL" && (c.원어강의 || "N") !== filterForeign) {
        return false;
      }
      if (filterDelivery !== "ALL") {
        const isOnline =
          (c.수업유형 || "").includes("온라인") ||
          (c.수업유형 || "").includes("원격") ||
          (c.수업유형 || "").includes("이러닝");
        if (filterDelivery === "ONLINE" && !isOnline) return false;
        if (filterDelivery === "OFFLINE" && isOnline) return false;
      }
      if (onlyWithSeats) {
        if ((c.정원 ?? 0) <= (c.수강 ?? 0)) return false;
      }
      if (filterDay !== "ALL") {
        const timeStr = c["시간표(시간)"] || c["시간표(교시)"] || "";
        if (!timeStr.includes(`${filterDay}(`)) return false;
      }

      const slots = parseTimeSlots(c);
      if (freeDays.length > 0 && slots.some((s) => freeDays.includes(s.day))) {
        return false;
      }
      if (morningMin !== null && slots.some((s) => s.startMin < morningMin)) {
        return false;
      }
      if (nightMin !== null && slots.some((s) => s.endMin > nightMin)) {
        return false;
      }
      if (
        (minStart !== null || maxEnd !== null) &&
        slots.length > 0 &&
        !slots.some(
          (s) =>
            (minStart === null || s.startMin >= minStart) &&
            (maxEnd === null || s.endMin <= maxEnd)
        )
      ) {
        return false;
      }

      if (q) {
        const hay = [c.교과목명, c.담당교수, c.학수번호]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    scopedCourses,
    courseSearch,
    filterCategory,
    filterCredit,
    filterDay,
    filterMethod,
    filterForeign,
    filterDelivery,
    onlyWithSeats,
    timeStartFilter,
    timeEndFilter,
    freeDays,
    excludeMorning,
    morningCutoff,
    excludeNight,
    nightCutoff,
  ]);

  function formatMin(m: number) {
    const h = String(Math.floor(m / 60)).padStart(2, "0");
    const min = String(m % 60).padStart(2, "0");
    return `${h}:${min}`;
  }

  const {
    displayCourses,
    conflictMap,
    conflictExcludedCount,
    unparsedExcludedCount,
  } = useMemo(() => {
    const map = new Map<
      number,
      Array<{ courseName: string; day: string; timeRange: string }>
    >();
    const selectedSlots = selectedCourses.map((s) => ({
      course: s,
      slots: parseTimeSlots(s),
    }));

    let conflictExcluded = 0;
    let unparsedExcluded = 0;
    const filtered: CourseRow[] = [];

    for (const c of searchedCourses) {
      const cSlots = parseTimeSlots(c);
      const overlaps: Array<{
        courseName: string;
        day: string;
        timeRange: string;
      }> = [];

      for (const { course: existing, slots: eSlots } of selectedSlots) {
        if (existing.순번 === c.순번) continue;
        for (const cs of cSlots) {
          for (const es of eSlots) {
            if (
              cs.day === es.day &&
              cs.startMin < es.endMin &&
              cs.endMin > es.startMin
            ) {
              overlaps.push({
                courseName: existing.교과목명 || "기존 강좌",
                day: cs.day,
                timeRange: `${formatMin(cs.startMin)}~${formatMin(cs.endMin)}`,
              });
            }
          }
        }
      }

      if (overlaps.length > 0) {
        map.set(c.순번, overlaps);
      }

      if (hideConflicts) {
        const isAlreadyAdded = selectedCourses.some((s) => s.순번 === c.순번);
        if (isAlreadyAdded) continue;
        if (overlaps.length > 0) {
          conflictExcluded++;
          continue;
        }
        if (cSlots.length === 0) {
          const method = c.수업유형 || "";
          const isAsyncOnline =
            method.includes("온라인") ||
            method.includes("원격") ||
            method.includes("이러닝");
          if (!isAsyncOnline) {
            unparsedExcluded++;
            continue;
          }
        }
      }

      filtered.push(c);
    }

    return {
      displayCourses: filtered,
      conflictMap: map,
      conflictExcludedCount: conflictExcluded,
      unparsedExcludedCount: unparsedExcluded,
    };
  }, [searchedCourses, selectedCourses, hideConflicts]);

  const PAGE_SIZE = 20;
  const totalPages = Math.max(1, Math.ceil(displayCourses.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCourses = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return displayCourses.slice(start, start + PAGE_SIZE);
  }, [displayCourses, safePage]);

  function resetCourseFilters() {
    setCourseSearch("");
    setFilterCategory("ALL");
    setFilterCredit("ALL");
    setFilterDay("ALL");
    setFilterMethod("ALL");
    setFilterForeign("ALL");
    setFilterDelivery("ALL");
    setTimeStartFilter("");
    setTimeEndFilter("");
    setOnlyWithSeats(false);
    setFreeDays([]);
    setExcludeMorning(false);
    setExcludeNight(false);
    setPage(1);
  }

  function getCourseCode(row: CourseRow): string {
    const haksu = row.학수번호 || "";
    return haksu.length >= 7 ? haksu.slice(0, 7) : haksu;
  }

  function handleAddCourse(course: CourseRow) {
    if (selectedCourses.some((c) => c.순번 === course.순번)) return;
    const code = getCourseCode(course);
    if (code && selectedCourses.some((c) => getCourseCode(c) === code)) return;
    setSelectedCourses((prev) => [...prev, course]);
    showToast(`'${course.교과목명}' 강좌를 시간표에 추가했습니다.`);
  }

  function handleRemoveCourse(id: number) {
    const target = selectedCourses.find((c) => c.순번 === id);
    setSelectedCourses((prev) => prev.filter((c) => c.순번 !== id));
    if (target) {
      showToast(`'${target.교과목명}' 강좌를 삭제했습니다.`);
    }
  }

  const plannerStats = useMemo(() => {
    let totalCredits = 0;
    let missingCredits = 0;
    const creditsByCategory = new Map<string, number>();
    const activeDays = new Set<string>();
    let hasUnscheduled = false;

    const morningMin = excludeMorning ? toMinOrNull(morningCutoff) : null;
    const nightMin = excludeNight ? toMinOrNull(nightCutoff) : null;
    const violatedCourses: string[] = [];

    for (const c of selectedCourses) {
      if (typeof c.학점 === "number") {
        totalCredits += c.학점;
        const cat = c.이수구분 || "기타";
        creditsByCategory.set(cat, (creditsByCategory.get(cat) ?? 0) + c.학점);
      } else {
        missingCredits++;
      }

      const slots = parseTimeSlots(c);
      if (slots.length === 0) {
        hasUnscheduled = true;
      } else {
        for (const s of slots) activeDays.add(s.day);
        const violatesFree =
          freeDays.length > 0 && slots.some((s) => freeDays.includes(s.day));
        const violatesMorning =
          morningMin !== null && slots.some((s) => s.startMin < morningMin);
        const violatesNight =
          nightMin !== null && slots.some((s) => s.endMin > nightMin);
        if (violatesFree || violatesMorning || violatesNight) {
          violatedCourses.push(c.교과목명 || String(c.순번));
        }
      }
    }

    const weekdayFreeDays = ["월", "화", "수", "목", "금"].filter(
      (d) => !activeDays.has(d)
    );

    // Count overlapping course pairs
    let conflictPairs = 0;
    const slotsByCourse = selectedCourses.map((c) => parseTimeSlots(c));
    for (let i = 0; i < slotsByCourse.length; i++) {
      for (let j = i + 1; j < slotsByCourse.length; j++) {
        const aSlots = slotsByCourse[i];
        const bSlots = slotsByCourse[j];
        const hasOverlap = aSlots.some((a) =>
          bSlots.some(
            (b) =>
              a.day === b.day && a.startMin < b.endMin && b.startMin < a.endMin
          )
        );
        if (hasOverlap) conflictPairs++;
      }
    }

    return {
      totalCredits,
      missingCredits,
      count: selectedCourses.length,
      conflictPairs,
      creditsByCategory: Array.from(creditsByCategory.entries()),
      activeDayCount: activeDays.size,
      weekdayFreeDays,
      hasUnscheduled,
      violatedCourses,
    };
  }, [
    selectedCourses,
    freeDays,
    excludeMorning,
    morningCutoff,
    excludeNight,
    nightCutoff,
  ]);

  function selectAll() {
    setSelectedCollege(null);
    setSelectedDepartment(null);
    setPage(1);
    setMobileMenuOpen(false);
  }

  function selectCollege(college: string) {
    setSelectedCollege(college);
    setSelectedDepartment(null);
    setPage(1);
    setMobileMenuOpen(false);
  }

  function selectDepartment(college: string, department: string) {
    setSelectedCollege(college);
    setSelectedDepartment(department);
    setPage(1);
    setMobileMenuOpen(false);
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
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/INU.png"
              alt="인천대학교 로고"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              인천대학교 2026-2학기 시간표 계획
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#004A98] bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#004A98] hover:bg-[#E8F1FC] transition-colors shrink-0"
          >
            대시보드로 돌아가기
          </Link>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 bg-white border-r border-[#E4EBF5] overflow-y-auto max-h-[calc(100vh-4rem)] sticky top-16">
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
          {/* Breadcrumb */}
          <nav aria-label="현재 위치" className="flex items-center flex-wrap gap-1.5 text-sm">
            <button
              type="button"
              onClick={selectAll}
              className={`cursor-pointer ${
                selectedCollege === null
                  ? "font-semibold text-slate-900"
                  : "text-slate-500 hover:text-[#004A98]"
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
                      : "text-slate-500 hover:text-[#004A98]"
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

          {fetchError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {fetchError}
            </div>
          )}

          {missingNotice && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 flex items-center justify-between gap-2">
              <span>{missingNotice}</span>
              <button
                type="button"
                onClick={() => setMissingNotice(null)}
                className="text-amber-700 hover:text-amber-900 font-semibold cursor-pointer"
              >
                닫기
              </button>
            </div>
          )}

          {/* 1~3. 요약 지표 3종 + 학점/공강 관리 */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">1. 신청 예정 총 학점</p>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  목표
                  <input
                    type="number"
                    min={0}
                    value={targetCredits}
                    onChange={(e) => setTargetCredits(Math.max(0, Number(e.target.value) || 0))}
                    className="w-14 rounded-md border border-[#E4EBF5] px-1.5 py-0.5 text-right text-xs font-semibold text-slate-800"
                  />
                  학점
                </label>
              </div>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-bold text-[#004A98]">
                  {plannerStats.totalCredits}학점
                </p>
                <span className="text-xs text-slate-500">
                  (남은 학점: {Math.max(0, targetCredits - plannerStats.totalCredits)}학점)
                </span>
              </div>
              {plannerStats.totalCredits > targetCredits && (
                <p className="text-[11px] font-semibold text-amber-600">
                  목표 학점을 {plannerStats.totalCredits - targetCredits}학점 초과했습니다.
                </p>
              )}
              {plannerStats.missingCredits > 0 && (
                <p className="text-[11px] text-amber-600">
                  학점 미기재 강좌 {plannerStats.missingCredits}개 포함
                </p>
              )}
              {plannerStats.creditsByCategory.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {plannerStats.creditsByCategory.map(([cat, cr]) => (
                    <span
                      key={cat}
                      className="inline-flex items-center rounded bg-[#F4F7FB] px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {cat} {cr}학점
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-500">2. 선택한 강좌 수</p>
              <p className="text-2xl font-bold text-slate-900">
                {plannerStats.count}개
              </p>
              <p className="text-xs text-slate-500">
                수강 요일: {plannerStats.activeDayCount}일 · 공강 요일:{" "}
                {plannerStats.weekdayFreeDays.length > 0
                  ? plannerStats.weekdayFreeDays.join(", ")
                  : "없음"}
              </p>
              {plannerStats.hasUnscheduled && (
                <p className="text-[11px] text-amber-600">
                  시간 미정 강좌가 포함되어 공강 요일이 확정된 것이 아닙니다.
                </p>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 space-y-1.5">
              <p className="text-xs font-medium text-slate-500">3. 시간 중복 강좌 쌍 수</p>
              <p
                className={`text-2xl font-bold ${
                  plannerStats.conflictPairs > 0 ? "text-red-600" : "text-slate-900"
                }`}
              >
                {plannerStats.conflictPairs}쌍
              </p>
              {plannerStats.violatedCourses.length > 0 && (
                <p className="text-[11px] text-amber-600">
                  공강/시간 제외 조건에 어긋난 기존 강좌:{" "}
                  {plannerStats.violatedCourses.join(", ")}
                </p>
              )}
            </div>
          </section>

          {/* 데스크톱 2열 (시간표 크게, 강좌 목록 작게) / 모바일 세로 배치 */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* 좌측: 4. 나의 시간표 + 7. 내가 추가한 강좌 목록 */}
            <div className="xl:col-span-7 space-y-6">
              <section className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">4. 나의 시간표</h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={activePlanId}
                      onChange={(e) => {
                        const found = plans.find((p) => p.id === e.target.value);
                        if (found) switchPlan(found);
                      }}
                      className="rounded-lg border border-[#E4EBF5] bg-[#F8FAFD] px-2.5 py-1 text-xs font-semibold text-slate-800"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleCreatePlan}
                      className="rounded-lg border border-[#E4EBF5] bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      + 새 시간표
                    </button>
                    <button
                      type="button"
                      onClick={handleRenamePlan}
                      className="rounded-lg border border-[#E4EBF5] bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      이름 변경
                    </button>
                    <button
                      type="button"
                      onClick={handleDuplicatePlan}
                      className="rounded-lg border border-[#E4EBF5] bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      복제
                    </button>
                    <button
                      type="button"
                      onClick={handleResetPlan}
                      className="rounded-lg border border-[#E4EBF5] bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      초기화
                    </button>
                    <button
                      type="button"
                      disabled={plans.length <= 1}
                      onClick={handleDeletePlan}
                      className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                    >
                      삭제
                    </button>
                    <button
                      type="button"
                      disabled={exportingImage}
                      onClick={handleExportImage}
                      className="rounded-lg bg-[#004A98] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#003875] disabled:opacity-50 cursor-pointer"
                    >
                      {exportingImage ? "저장 중…" : "이미지 저장"}
                    </button>
                  </div>
                </div>

                {plans.length > 1 && (
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 bg-[#F8FAFD] rounded-xl p-2.5 border border-[#E4EBF5]">
                    {plans.map((p) => {
                      const pCourses = p.courseIds
                        .map((id) => courseById.get(id))
                        .filter((c): c is CourseRow => Boolean(c));
                      const pCredits = pCourses.reduce(
                        (s, c) => s + (typeof c.학점 === "number" ? c.학점 : 0),
                        0
                      );
                      const pDays = new Set(
                        pCourses.flatMap((c) => parseTimeSlots(c).map((s) => s.day))
                      );
                      const pFree = ["월", "화", "수", "목", "금"].filter(
                        (d) => !pDays.has(d)
                      );
                      return (
                        <span
                          key={p.id}
                          className={`px-2 py-0.5 rounded-md ${
                            p.id === activePlanId
                              ? "bg-[#E8F1FC] text-[#004A98] font-semibold"
                              : "bg-white border border-slate-200"
                          }`}
                        >
                          {p.name}: {pCredits}학점 · {pCourses.length}과목 ·{" "}
                          {pDays.size}일 (공강{" "}
                          {pFree.length > 0 ? pFree.join(",") : "없음"})
                        </span>
                      );
                    })}
                  </div>
                )}

                <div ref={timetableExportRef} className="bg-white p-3 rounded-xl space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E4EBF5]">
                    <div className="flex items-center gap-2 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/INU.png"
                        alt="인천대학교 로고"
                        className="w-7 h-7 rounded-md object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          인천대학교 2026학년도 2학기 ·{" "}
                          {plans.find((p) => p.id === activePlanId)?.name ?? "시간표"}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#004A98] shrink-0">
                      총 {plannerStats.totalCredits}학점
                    </span>
                  </div>

                  <WeeklyTimetable
                    selectedCourses={selectedCourses}
                    previewCourse={previewCourse}
                    previewHasConflict={
                      previewCourse
                        ? (conflictMap.get(previewCourse.순번)?.length ?? 0) > 0
                        : false
                    }
                    onRemoveCourse={handleRemoveCourse}
                  />

                  <p className="text-[10px] text-slate-400 text-right pt-1">
                    ※ 본 시간표는 실제 학교에서 발급한 공식 시간표가 아닌 개인 계획용 시간표입니다.
                  </p>
                </div>
              </section>

              <section className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5">
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  7. 내가 추가한 강좌 목록 ({selectedCourses.length}개)
                </h2>
                {selectedCourses.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    아직 추가한 강좌가 없습니다.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {selectedCourses.map((c) => (
                      <div
                        key={c.순번}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {c.교과목명}{" "}
                            <span className="font-mono font-normal text-slate-400">
                              {c.학수번호}
                            </span>
                          </p>
                          <p className="text-slate-500 truncate">
                            {c.담당교수 || "-"} · {c.학점 ?? "미기재"}학점
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCourse(c.순번)}
                          className="shrink-0 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-red-700 font-medium hover:bg-red-100 cursor-pointer"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* 우측: 5. 강좌 필터(접기/펼치기) + 6. 선택 범위의 강좌 목록 */}
            <div className="xl:col-span-5 space-y-4">
              <section className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">5. 필터</h2>
                    <button
                      type="button"
                      onClick={() => setShowFilters((v) => !v)}
                      className="rounded-lg border border-[#E4EBF5] bg-[#F8FAFD] px-2.5 py-1 text-xs font-semibold text-[#004A98] hover:bg-[#E8F1FC] cursor-pointer"
                    >
                      {showFilters ? "필터 접기" : "필터 열기"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={resetCourseFilters}
                    className="text-xs text-slate-500 hover:text-[#004A98] cursor-pointer"
                  >
                    필터 초기화
                  </button>
                </div>

                {showFilters && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">

                  <select
                    value={filterCategory}
                    onChange={(e) => {
                      setFilterCategory(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-[#E4EBF5] bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
                  >
                    <option value="ALL">전체 이수구분</option>
                    {filterOptions.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterCredit}
                    onChange={(e) => {
                      setFilterCredit(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-[#E4EBF5] bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
                  >
                    <option value="ALL">전체 학점</option>
                    {filterOptions.credits.map((cr) => (
                      <option key={cr} value={String(cr)}>
                        {cr}학점
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterDay}
                    onChange={(e) => {
                      setFilterDay(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-[#E4EBF5] bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
                  >
                    <option value="ALL">전체 요일</option>
                    {["월", "화", "수", "목", "금", "토", "일"].map((d) => (
                      <option key={d} value={d}>
                        {d}요일
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterMethod}
                    onChange={(e) => {
                      setFilterMethod(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-[#E4EBF5] bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
                  >
                    <option value="ALL">전체 수업방법</option>
                    {filterOptions.methods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterForeign}
                    onChange={(e) => {
                      setFilterForeign(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-[#E4EBF5] bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
                  >
                    <option value="ALL">원어강의 전체</option>
                    <option value="Y">원어강의만</option>
                    <option value="N">일반강의만</option>
                  </select>

                  <select
                    value={filterDelivery}
                    onChange={(e) => {
                      setFilterDelivery(e.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-[#E4EBF5] bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#004A98]"
                  >
                    <option value="ALL">온라인·대면 전체</option>
                    <option value="ONLINE">온라인 강좌</option>
                    <option value="OFFLINE">대면 강좌</option>
                  </select>

                  <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-700">
                    <label className="inline-flex items-center gap-1.5">
                      <span>시작</span>
                      <input
                        type="time"
                        value={timeStartFilter}
                        onChange={(e) => {
                          setTimeStartFilter(e.target.value);
                          setPage(1);
                        }}
                        className="rounded-lg border border-[#E4EBF5] px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <span>종료</span>
                      <input
                        type="time"
                        value={timeEndFilter}
                        onChange={(e) => {
                          setTimeEndFilter(e.target.value);
                          setPage(1);
                        }}
                        className="rounded-lg border border-[#E4EBF5] px-2 py-1 text-xs"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={onlyWithSeats}
                        onChange={(e) => {
                          setOnlyWithSeats(e.target.checked);
                          setPage(1);
                        }}
                        className="rounded border-slate-300 text-[#004A98]"
                      />
                      잔여 정원 있는 강좌만 보기
                    </label>
                  </div>

                  {/* 공강 및 시간대 제외 설정 */}
                  <div className="sm:col-span-2 lg:col-span-3 border-t border-[#E4EBF5] pt-2.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-700">공강 요일 제외:</span>
                      {["월", "화", "수", "목", "금", "토"].map((d) => {
                        const active = freeDays.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setFreeDays((prev) =>
                                prev.includes(d)
                                  ? prev.filter((x) => x !== d)
                                  : [...prev, d]
                              );
                              setPage(1);
                            }}
                            className={`px-2 py-0.5 rounded-md border text-xs cursor-pointer ${
                              active
                                ? "bg-[#004A98] text-white border-[#004A98]"
                                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={excludeMorning}
                          onChange={(e) => {
                            setExcludeMorning(e.target.checked);
                            setPage(1);
                          }}
                        />
                        오전 수업 제외
                        <input
                          type="time"
                          value={morningCutoff}
                          onChange={(e) => {
                            setMorningCutoff(e.target.value);
                            setPage(1);
                          }}
                          className="rounded border border-[#E4EBF5] px-1.5 py-0.5 text-xs"
                        />
                        이전
                      </label>

                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={excludeNight}
                          onChange={(e) => {
                            setExcludeNight(e.target.checked);
                            setPage(1);
                          }}
                        />
                        야간 수업 제외
                        <input
                          type="time"
                          value={nightCutoff}
                          onChange={(e) => {
                            setNightCutoff(e.target.value);
                            setPage(1);
                          }}
                          className="rounded border border-[#E4EBF5] px-1.5 py-0.5 text-xs"
                        />
                        이후
                      </label>
                    </div>
                  </div>
                </div>
                )}
              </section>

              <section className="bg-white rounded-2xl border border-[#E4EBF5] shadow-[0_2px_10px_rgba(15,23,42,0.03)] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E4EBF5] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      6. 선택 범위의 강좌 목록
                    </h2>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={hideConflicts}
                      onClick={() => {
                        setHideConflicts((v) => !v);
                        setPage(1);
                      }}
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                        hideConflicts
                          ? "bg-[#004A98] text-white border-[#004A98]"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span>시간 중복 없는 강좌만 보기</span>
                      <span className="text-[10px] opacity-90">
                        {hideConflicts ? "ON" : "OFF"}
                      </span>
                    </button>
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                    <span>전체 후보: {searchedCourses.length.toLocaleString()}개</span>
                    {hideConflicts && (
                      <>
                        <span>
                          시간 중복 제외: {conflictExcludedCount.toLocaleString()}개
                        </span>
                        <span>
                          시간 미확인(시간 미정 등) 제외:{" "}
                          {unparsedExcludedCount.toLocaleString()}개
                        </span>
                      </>
                    )}
                    <span className="font-semibold text-slate-700">
                      표시: {displayCourses.length.toLocaleString()}개
                    </span>
                  </div>
                </div>

                {pagedCourses.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    검색 결과 없음
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {pagedCourses.map((c) => {
                      const isSameSection = selectedCourses.some(
                        (s) => s.순번 === c.순번
                      );
                      const code = getCourseCode(c);
                      const isSameCourse =
                        !isSameSection &&
                        Boolean(code) &&
                        selectedCourses.some((s) => getCourseCode(s) === code);
                      const conflicts = conflictMap.get(c.순번) ?? [];
                      const hasConflict = conflicts.length > 0;
                      const isDisabled = isSameSection || isSameCourse || hasConflict;

                      return (
                        <div
                          key={c.순번}
                          onMouseEnter={() => setPreviewCourse(c)}
                          onMouseLeave={() => setPreviewCourse(null)}
                          onClick={() =>
                            setPreviewCourse((prev) =>
                              prev?.순번 === c.순번 ? null : c
                            )
                          }
                          className="p-4 hover:bg-[#F8FAFD] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center flex-wrap gap-2">
                              <span className="font-semibold text-sm text-slate-900">
                                {c.교과목명}
                              </span>
                              <span className="font-mono text-xs text-slate-500">
                                {c.학수번호}
                              </span>
                              <span className="inline-flex items-center rounded-md bg-[#E8F1FC] px-2 py-0.5 text-[11px] font-semibold text-[#004A98]">
                                {c.이수구분}
                              </span>
                              <span className="text-xs text-slate-500">
                                {c.학점 !== null ? `${c.학점}학점` : "학점 미기재"}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                              <span>
                                {c["대학(원)"]} · {c["학과(부)"]}
                              </span>
                              <span>교수: {c.담당교수 || "-"}</span>
                              <span>
                                수강/정원: {c.수강 ?? 0}/{c.정원 ?? 0}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600">
                              <span>
                                {c["시간표(시간)"] || c["시간표(교시)"] || "시간표 없음"}
                              </span>
                              {c.강의실 && (
                                <span className="text-slate-400 ml-2">
                                  · {c.강의실}
                                </span>
                              )}
                            </div>
                            {hasConflict && (
                              <p className="text-xs font-semibold text-red-600">
                                시간 중복:{" "}
                                {conflicts
                                  .map(
                                    (cf) =>
                                      `${cf.courseName} (${cf.day} ${cf.timeRange})`
                                  )
                                  .join(", ")}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddCourse(c);
                            }}
                            className="shrink-0 rounded-xl border border-[#004A98] bg-white px-3 py-1.5 text-xs font-semibold text-[#004A98] hover:bg-[#E8F1FC] disabled:opacity-45 disabled:hover:bg-white transition-colors cursor-pointer"
                          >
                            {isSameSection
                              ? "추가됨"
                              : isSameCourse
                                ? "동일과목"
                                : hasConflict
                                  ? "시간 중복"
                                  : "+ 추가"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[#E4EBF5] px-4 py-3 bg-[#F8FAFD] text-xs text-slate-600">
                  <div>
                    {displayCourses.length === 0
                      ? "0건"
                      : `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                          safePage * PAGE_SIZE,
                          displayCourses.length
                        )} / ${displayCourses.length.toLocaleString()}건`}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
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
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      다음
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>

          <footer className="mt-10 border-t border-slate-200 pt-6 pb-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>제작자: 설유환</span>
            <div className="flex items-center gap-4">
              <a
                href="https://www.inu.ac.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#004A98] transition-colors"
              >
                인천대학교 홈페이지
              </a>
              <a
                href="https://portal.inu.ac.kr"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#004A98] transition-colors"
              >
                INU 포털
              </a>
            </div>
          </footer>
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 text-white px-4 py-2.5 text-xs font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
