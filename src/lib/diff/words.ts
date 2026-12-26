export interface DiffToken {
  type: "equal" | "removed" | "added";
  text: string;
}

function tokenizeWords(input: string): string[] {
  return input.split(/(\s+)/).filter((part) => part.length > 0);
}

/**
 * Clean word-level LCS diff preserving whitespace so rendered diffs stay readable.
 * Falls back to whole-block replacement on very long inputs to keep rendering instantaneous.
 */
export function diffWords(before: string, after: string): DiffToken[] {
  if (before === after) {
    return before ? [{ type: "equal", text: before }] : [];
  }

  const a = tokenizeWords(before);
  const b = tokenizeWords(after);
  const n = a.length;
  const m = b.length;

  // Guard against quadratic memory on huge pasted texts.
  if (n * m > 120_000) {
    const out: DiffToken[] = [];
    if (before) out.push({ type: "removed", text: before });
    if (after) out.push({ type: "added", text: after });
    return out;
  }

  // Build DP table from the end for simple forward reconstruction.
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      raw.push({ type: "equal", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: "removed", text: a[i] });
      i++;
    } else {
      raw.push({ type: "added", text: b[j] });
      j++;
    }
  }
  while (i < n) {
    raw.push({ type: "removed", text: a[i++] });
  }
  while (j < m) {
    raw.push({ type: "added", text: b[j++] });
  }

  // Merge adjacent tokens of the same type for clean rendering.
  const merged: DiffToken[] = [];
  for (const token of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === token.type) {
      prev.text += token.text;
    } else {
      merged.push({ ...token });
    }
  }

  return merged;
}
