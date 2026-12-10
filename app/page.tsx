import { createClient } from "@/lib/supabase/server";
import TimetableDashboard, { type CourseRow } from "@/components/TimetableDashboard";

const SELECT_COLUMNS = [
  "순번",
  "학기",
  '"대학(원)"',
  '"학과(부)"',
  "학년",
  "이수구분",
  "이수영역",
  "학수번호",
  "교과목명",
  '"교과목명(영문)"',
  "담당교수",
  "소속",
  "강의실",
  '"시간표(교시)"',
  '"시간표(시간)"',
  "교시유형",
  "학점",
  "시수",
  "정원",
  "수강",
  "수업구분",
  "수업유형",
  "원어강의",
].join(",");

async function fetchAllCourses(supabase: Awaited<ReturnType<typeof createClient>>) {
  const pageSize = 1000;
  const allRows: CourseRow[] = [];
  let from = 0;
  let expectedCount: number | null = null;

  while (true) {
    const { data, error, count } = await supabase
      .from("종합강의시간표_26_2학기")
      .select(SELECT_COLUMNS, from === 0 ? { count: "exact" } : undefined)
      .order("순번", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      return { courses: allRows, error: error.message, expectedCount };
    }

    if (from === 0 && typeof count === "number") {
      expectedCount = count;
    }

    const batch = (data ?? []) as unknown as CourseRow[];
    allRows.push(...batch);

    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  if (expectedCount !== null && allRows.length !== expectedCount) {
    return {
      courses: allRows,
      error: `전체 건수 검증 불일치: 기대 ${expectedCount}건, 조회 ${allRows.length}건`,
      expectedCount,
    };
  }

  return { courses: allRows, error: null, expectedCount };
}

export default async function HomePage() {
  const supabase = await createClient();
  const { courses, error } = await fetchAllCourses(supabase);

  return (
    <TimetableDashboard
      courses={courses}
      fetchError={error}
    />
  );
}
