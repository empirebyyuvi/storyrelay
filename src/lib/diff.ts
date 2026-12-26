export interface DiffPart {
  type: "same" | "add" | "del";
  value: string;
}

const MAX_CELLS = 4_000_000;

/** Longest-common-subsequence diff over words (lines for very large inputs). */
export function diffText(before: string, after: string): DiffPart[] {
  let a: string[] = before.match(/\s+|[^\s]+/g) ?? [];
  let b: string[] = after.match(/\s+|[^\s]+/g) ?? [];
  if (a.length * b.length > MAX_CELLS) {
    a = before.split(/(?<=\n)/);
    b = after.split(/(?<=\n)/);
  }

  const parts: DiffPart[] = [];
  const push = (type: DiffPart["type"], value: string) => {
    const last = parts[parts.length - 1];
    if (last?.type === type) last.value += value;
    else parts.push({ type, value });
  };

  // Trim the shared prefix and suffix to keep the table small.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  if (start) push("same", a.slice(0, start).join(""));

  const x = a.slice(start, endA);
  const y = b.slice(start, endB);
  const width = y.length + 1;
  const table = new Uint32Array((x.length + 1) * width);
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      table[i * width + j] =
        x[i] === y[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      push("same", x[i]);
      i++;
      j++;
    } else if (i < x.length && (j >= y.length || table[(i + 1) * width + j] >= table[i * width + j + 1])) {
      push("del", x[i++]);
    } else {
      push("add", y[j++]);
    }
  }

  if (endA < a.length) push("same", a.slice(endA).join(""));
  return parts;
}
