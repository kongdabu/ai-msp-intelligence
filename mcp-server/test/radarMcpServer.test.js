import assert from "node:assert/strict";
import test from "node:test";
import { createRadarMcpServer } from "../src/radarMcpServer.js";

function sampleReportWithUrl(url) {
  return {
    reportDate: "2026-08-29",
    reportType: "AI_SERVICES_RADAR",
    title: "테스트 보고서",
    executiveView: "경영진 요약",
    strategicInterpretation: "전략 해석",
    markdown: "# 본문",
    signals: [
      {
        company: "OpenAI",
        category: "AI_PRICING",
        importance: "HIGH",
        signal: "신호",
        fact: "사실",
        whatChanged: "변화",
        industryImpact: "영향",
        recommendedAction: "권고",
        sources: [
          {
            publisher: "OpenAI",
            title: "발표",
            url,
            sourceType: "OFFICIAL"
          }
        ]
      }
    ]
  };
}

test("save_radar_report 스키마는 javascript: 스킴 URL을 거부하고 https:// URL을 허용한다", () => {
  const server = createRadarMcpServer({
    saveReport: async () => ({}),
    getReport: async () => ({}),
    searchSignals: async () => ({})
  });

  const registeredTool = server._registeredTools["save_radar_report"];
  assert.ok(registeredTool, "save_radar_report 툴이 등록되어 있어야 합니다.");

  const badResult = registeredTool.inputSchema.safeParse(sampleReportWithUrl("javascript:alert(1)"));
  assert.equal(badResult.success, false);

  const dataResult = registeredTool.inputSchema.safeParse(sampleReportWithUrl("data:text/html,<script>alert(1)</script>"));
  assert.equal(dataResult.success, false);

  const goodResult = registeredTool.inputSchema.safeParse(sampleReportWithUrl("https://openai.com/news"));
  assert.equal(goodResult.success, true);
});
