import { applyReplacement, type ReplacementOptions } from "./change-service.js";

export interface ChangeResult {
  index: number;
  replacementsApplied: number;
}

export interface BatchReplacementResult {
  content: string;
  replacementsApplied: number;
  changeResults: ChangeResult[];
}

export function applyReplacementBatch(
  content: string,
  changes: ReplacementOptions[],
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
