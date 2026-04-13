export interface ReplacementOptions {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
}

export interface ReplacementResult {
  content: string;
  replacementsApplied: number;
}

export function applyReplacement(
  content: string,
  options: ReplacementOptions,
): ReplacementResult {
  const { find, replaceWith, replaceAll = false, caseSensitive = false } = options;

  if (find.trim().length === 0) {
    throw new Error("find must be a non-empty string");
  }

  const searchContent = caseSensitive ? content : content.toLowerCase();
  const searchFind = caseSensitive ? find : find.toLowerCase();
  const matches: Array<[number, number]> = [];
  let searchStart = 0;

  while (searchStart <= searchContent.length) {
    const matchIndex = searchContent.indexOf(searchFind, searchStart);
    if (matchIndex === -1) {
      break;
    }

    matches.push([matchIndex, matchIndex + find.length]);

    if (!replaceAll) {
      break;
    }

    searchStart = matchIndex + find.length;
  }

  if (matches.length === 0) {
    return {
      content,
      replacementsApplied: 0,
    };
  }

  const segments: string[] = [];
  let lastIndex = 0;

  for (const [start, end] of matches) {
    segments.push(content.slice(lastIndex, start), replaceWith);
    lastIndex = end;
  }

  segments.push(content.slice(lastIndex));

  return {
    content: segments.join(""),
    replacementsApplied: matches.length,
  };
}
