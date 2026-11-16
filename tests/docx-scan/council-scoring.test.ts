import { describe, expect, it } from "vitest";
import { readScoreContent } from "@/features/councils/scoring";

describe("saved council scores", () => {
  it("opens legacy comments without inventing detailed scores", () => {
    expect(readScoreContent('{"comment":"Legacy review"}')).toMatchObject({ comment: "Legacy review", criteriaScores: undefined });
    expect(readScoreContent("invalid JSON")).toEqual({});
    expect(readScoreContent(undefined)).toEqual({});
  });

  it("restores parent and child scores including zero and preserves extra content", () => {
    const content = { comment: "Review", hasViolation: true, violation: "Evidence", attachment: "kept",
      criteriaScores: [{ id: "parent", subCriteriaScores: [{ id: "child", score: 0 }] }, { id: "leaf", score: 30 }] };
    expect(readScoreContent(content)).toEqual(content);
    expect(readScoreContent(JSON.stringify(content))).toEqual(content);
  });

  it("ignores malformed saved fields", () => {
    expect(readScoreContent({ criteriaScores: [null, { id: "p", subCriteriaScores: [null, { id: "bad", score: "10" }, { id: "ok", score: 10 }] }], comment: 12 }))
      .toMatchObject({ comment: undefined, criteriaScores: [{ id: "p", subCriteriaScores: [{ id: "ok", score: 10 }] }] });
  });
});

it("preserves the selected level instead of inventing a numeric score", () => {
  const content={criteriaScores:[{id:"parent",selectedLevelId:"level"}],comment:"Review"};
  expect(readScoreContent(JSON.stringify(content))).toEqual(content);
});
