import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import TimetablePlanner from "@/components/TimetablePlanner";
import type { CourseRow } from "@/components/TimetableDashboard";

export const metadata: Metadata = {
  title: "인천대학교 2026-2학기 시간표 계획",
  description: "인천대학교 2026-2학기 시간표 계획",
};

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

  while (true) {
    const { data, error } = await supabase
      .from("종합강의시간표_26_2학기")
      .select(SELECT_COLUMNS)
      .order("순번", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      return { courses: allRows, error: error.message };
    }

    const batch = (data ?? []) as unknown as CourseRow[];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return { courses: allRows, error: null };
}

export default async function TimetablePage() {
  const supabase = await createClient();
  const { courses, error } = await fetchAllCourses(supabase);

  return <TimetablePlanner courses={courses} fetchError={error} />;
}
