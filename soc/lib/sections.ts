// Tách phần chữ của bài thành các mục đánh số ("1. …", "2. …") để làm mục lục và thu gọn.

export interface TextSection {
  /** Số thứ tự ghi trong bài. */
  number: number;
  title: string;
  body: string;
}

/** Bài không chia mục đánh số thì trả về mảng rỗng, khi đó hiện nguyên phần chữ. */
export function splitSections(content: string): { intro: string; sections: TextSection[] } {
  const parts = content.split(/(?:^|\n\n)(?=\d+\. )/).filter((p) => p.trim());
  const sections: TextSection[] = [];
  let intro = "";
  for (const part of parts) {
    const m = /^(\d+)\. ([^\n]+)\n?([\s\S]*)$/.exec(part);
    if (m) sections.push({ number: Number(m[1]), title: m[2].trim(), body: m[3].trim() });
    else intro = part.trim();
  }
  return { intro, sections };
}

/** Tách câu để hiện thành gạch đầu dòng, giữ nguyên từng chữ. */
export function sentences(text: string): string[] {
  return text.split(/(?<=\.)\s+(?=\p{Lu})/u).filter(Boolean);
}
