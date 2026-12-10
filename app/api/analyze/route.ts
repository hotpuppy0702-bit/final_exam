import { google } from "@ai-sdk/google";
import { streamText } from "ai";

export async function POST(req: Request) {
  const { scopeName, metrics, breakdown } = await req.json();

  const result = streamText({
    model: google("gemini-3.1-flash-lite-preview"),
    system: `당신은 인천대학교 2026-2학기 교과목 데이터를 분석하는 교육과정 데이터 분석가입니다.
반드시 아래 규칙을 지키세요:
1. 제공된 집계 수치만 근거로 사용하고, 제공되지 않은 수치는 절대 추측하지 마세요.
2. 관찰한 사실(수치)과 해석을 명확히 구분해 작성하세요.
3. 비교 데이터 없이 "다른 학과보다 높다/낮다"고 쓰지 마세요.
4. 개설 현황·수강률만 보고 강의 품질이나 학생 선호도를 단정하지 마세요.
5. 반드시 아래 5개 섹션 구조의 한국어 Markdown으로만 응답하세요.

[AI 분석 결과 구조]
### 1. 핵심 요약
- 선택한 범위의 눈에 띄는 특징 3가지

### 2. 강의 개설 및 수강 현황
- 총 강좌 수, 총 수강인원, 평균 수강률, 원어 강의 비율 요약

### 3. 강좌 구성
- 이수구분, 수업방법, 학점 분포의 특징

### 4. 시간표 특징
- 강좌가 집중된 요일과 시간대

### 5. 해석 시 유의사항
- 누락된 지표와 데이터의 한계 (예: 총 수강인원은 고유 학생 수가 아님, 요일·시간 합계는 복수 시간대 개설로 총 강좌 수와 다를 수 있음 등)`,
    prompt: `분석 대상 범위: [${scopeName}]

[핵심 지표]
- 총 강좌 수(중복 제거 분반): ${metrics.totalSections}개
- 총 수강인원(분반별 합계, 고유 학생 수 아님): ${metrics.enrolledSum ?? "데이터 없음"}명 (집계 대상: ${metrics.enrolledValidCount}/${metrics.totalSections}개 분반)
- 평균 수강률: ${metrics.avgFillRate !== null ? `${metrics.avgFillRate.toFixed(1)}%` : "데이터 없음"} (집계 대상: ${metrics.rateValidCount}/${metrics.totalSections}개 분반)
- 원어 강의 비율: ${metrics.foreignRatio !== null ? `${metrics.foreignRatio.toFixed(1)}% (${metrics.foreignCount}개 분반)` : "데이터 없음"} (집계 대상: ${metrics.foreignValidCount}/${metrics.totalSections}개 분반)

[세부 분포]
- 이수구분별 강좌 수: ${JSON.stringify(breakdown.categories)}
- 수업방법(수업유형) 분포: ${JSON.stringify(breakdown.methods)}
- 학점 분포: ${JSON.stringify(breakdown.credits)}
- 요일별 강좌 수: ${JSON.stringify(breakdown.days)}
- 시작 시각별 강좌 수: ${JSON.stringify(breakdown.times)}`,
  });

  return result.toTextStreamResponse();
}
