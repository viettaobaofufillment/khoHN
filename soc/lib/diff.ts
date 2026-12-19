// So sánh hai văn bản theo từng từ (thuật toán LCS, dãy con chung dài nhất).
// Tự viết thay cho thư viện ngoài: kết quả luôn giống nhau với cùng đầu vào,
// không phụ thuộc đồng hồ hệ thống (Next.js yêu cầu điều này khi dựng sẵn trang).

export interface DiffPart {
  value: string;
  added: boolean;
  removed: boolean;
}

/** Tách thành từ, khoảng trắng và dấu câu (giữ nguyên để ghép lại đúng văn bản gốc). */
export function tokenize(text: string): string[] {
  return text.match(/\s+|[^\s.,;:!?()"“”]+|[.,;:!?()"“”]/gu) ?? [];
}

export function diffWords(oldText: string, newText: string): DiffPart[] {
  const a = tokenize(oldText);
  const b = tokenize(newText);
  const n = a.length;
  const m = b.length;
  // dp[i][j] = độ dài LCS của a[i..] và b[j..]
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  const push = (value: string, added: boolean, removed: boolean) => {
    const last = parts[parts.length - 1];
    if (last && last.added === added && last.removed === removed) last.value += value;
    else parts.push({ value, added, removed });
  };

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(a[i], false, false);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push(a[i], false, true);
      i++;
    } else {
      push(b[j], true, false);
      j++;
    }
  }
  while (i < n) push(a[i++], false, true);
  while (j < m) push(b[j++], true, false);
  return parts;
}
