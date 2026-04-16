import { applyReplacement } from "./change-service.js";
import type { ChangeResult, ReplaceChange } from "../types.js";

export interface BatchReplacementResult {
  content: string;
  replacementsApplied: number;
  changeResults: ChangeResult[];
}

export function applyReplacementBatch(
  content: string,
  changes: ReplaceChange[],
): BatchReplacementResult {
  let workingContent = content;
  let replacementsApplied = 0;
  const changeResults: ChangeResult[] = [];

  changes.forEach((change, index) => {
    const result = applyReplacement(workingContent, change);
    workingContent = result.content;
    replacementsApplied += result.replacementsApplied;
    changeResults.push({
      index,
      replacementsApplied: result.replacementsApplied,
    });
  });

  return {
    content: workingContent,
    replacementsApplied,
    changeResults,
  };
}
