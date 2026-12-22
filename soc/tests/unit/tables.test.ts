// Đối chiếu từng ô của bảng ĐVVC và bảng hạn bàn giao với bản tin Tết Dương lịch 2027.
import { describe, expect, it } from "vitest";
import { getCarrierSchedules, getDeadlineTables, getPolicy } from "@/lib/data";
import { effectState } from "@/lib/effect";
import { CARRIER_SCHEDULES, DEADLINE_TABLES } from "@/lib/live-data";
import { sentences, splitSections } from "@/lib/sections";

const ID = "shopee-tet-duong-lich-2027";
const content = getPolicy(ID)!.content;
/** Lấy phần chữ của mục số n trong bài (đã đọc riêng từ ảnh ngày 21/12). */
const section = (n: number) => content.split(/\n\n(?=\d+\. )/)[n - 1];
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const table = (id: string) => DEADLINE_TABLES.find((t) => t.id === id)!;

// Chép lại từ ảnh theo từng dòng: X = ô đỏ (nghỉ), * = hạn chế, . = bình thường.
const SYMBOL = { off: "X", limited: "*", normal: "." } as const;
const EXPECTED = {
  "tet27-lay-giao-tra": {
    SPX: "X.", "Giao Hàng Nhanh": "*.", "Viettel Post": "*.", "Vietnam Post": "..", "BEST Express": "*.",
    "Grab Express": "..", "SPX Instant": "..", "Be Delivery": "..", Ahamove: "..", "Green SM": "**",
  },
  "tet27-lich-buu-cuc": {
    SPX: "X..", "Giao Hàng Nhanh": "*..", "Viettel Post": "*..", "Vietnam Post": "...", "BEST Express": "*..",
    "Grab Express": "X..", "SPX Instant": "***", "Be Delivery": "XXX", Ahamove: "X..", "Green SM": "X*.",
  },
};

describe("Lịch hãng vận chuyển", () => {
  it.each(CARRIER_SCHEDULES.map((s) => [s.id, s] as const))("%s: từng ô khớp bản tin", (id, s) => {
    const got = Object.fromEntries(s.rows.map((r) => [r.carrier, r.cells.map((c) => SYMBOL[c]).join("")]));
    expect(got).toEqual(EXPECTED[id as keyof typeof EXPECTED]);
    expect(s.rows).toHaveLength(10);
  });

  it("chỉ có những ngày bản tin nêu", () => {
    const [ship, post] = getCarrierSchedules(ID);
    expect(ship.dates).toEqual(["2027-01-01", "2027-01-02"]);
    expect(post.dates).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});

describe("Hạn bàn giao", () => {
  it.each([
    ["tet27-han-nhanh", 3, 5],
    ["tet27-han-cong-kenh", 4, 6],
  ] as const)("%s khớp phần chữ trong bài", (id, n, count) => {
    const lines = table(id).rows.map(
      (r) => `- Đơn ${dm(r.order_date)} ${r.order_time!.toLowerCase()}: ${r.deadlines.map(dm).join(" / ")}`,
    );
    expect(section(n).split("\n").filter((l) => l.startsWith("- "))).toEqual(lines);
    expect(lines).toHaveLength(count);
  });

  it("tự vận chuyển khớp phần chữ (31/12 và 01/01 gộp một dòng trong bài)", () => {
    const rows = table("tet27-han-tu-van-chuyen").rows.map((r) => [dm(r.order_date), r.deadlines.map(dm).join(" / ")]);
    expect(rows).toHaveLength(5);
    expect(rows[3][1]).toBe(rows[4][1]);
    const lines = [...rows.slice(0, 3), ["31/12 và 01/01", rows[3][1]]].map(([d, v]) => `- Đơn ${d}: ${v}`);
    expect(section(5).split("\n").slice(1)).toEqual(lines);
  });

  it("mốc tính giao hàng nhanh khớp phần chữ", () => {
    const lines = table("tet27-han-giao-nhanh").rows.map((r) => {
      const time = r.order_time === "Cả ngày" ? "" : ` ${r.order_time!.toLowerCase()}`;
      return `- Đơn ${dm(r.order_date)}${time}: ${r.deadlines[0].slice(11).replace(":", "h")} ngày ${dm(r.deadlines[0])}.`;
    });
    expect(section(7).split("\n").slice(1)).toEqual(lines);
  });
});

describe("Các mục của trang chi tiết", () => {
  const { intro, sections } = splitSections(content);

  it("tách đủ 9 mục, không mất chữ nào", () => {
    expect(intro).toBe("");
    expect(sections.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(sections.map((s) => `${s.number}. ${s.title}\n${s.body}`).join("\n\n")).toBe(content);
    expect(getPolicy(ID)!.toc).toHaveLength(sections.length);
    expect(splitSections("Bài không chia mục.")).toEqual({ intro: "Bài không chia mục.", sections: [] });
  });

  it("bảng gắn đúng mục", () => {
    const title = (n: number) => sections.find((s) => s.number === n)!.title;
    for (const [id, word] of [["tet27-han-nhanh", "Nhanh"], ["tet27-han-cong-kenh", "cồng kềnh"], ["tet27-han-tu-van-chuyen", "tự vận chuyển"], ["tet27-han-giao-nhanh", "giao hàng nhanh"]])
      expect(title(table(id).section), id).toContain(word);
    expect(CARRIER_SCHEDULES.map((s) => title(s.section))).toEqual([expect.stringContaining("lấy/giao/trả"), "Lịch bưu cục"]);
  });

  it("ghi chú trong phần chữ mục 1, 2 vẫn còn dưới bảng", () => {
    expect(section(1)).toContain("Shopee không phân bổ đơn mới");
    expect(CARRIER_SCHEDULES[0].notes[0]).toContain("Shopee không phân bổ đơn mới");
    expect(section(2)).toContain(CARRIER_SCHEDULES[1].notes[0]);
  });

  it("tách câu phần ảnh hưởng, giữ nguyên chữ", () => {
    const text = getPolicy(ID)!.operational_impact;
    expect(sentences(text).join(" ")).toBe(text);
    expect(sentences(text)).toHaveLength(4);
  });

  it("mốc khác trên bản in: mọi giờ và ngày đều có trong mục 6, 7, 8 của bài", () => {
    const source = [6, 7, 8].map(section).join("\n");
    const notes = getPolicy(ID)!.print_notes!;
    const marks = notes.join(" ").match(/\d{1,2}h(\d{2})?|\d{2}\/\d{2}/g)!;
    expect(marks.length).toBeGreaterThan(10);
    for (const m of marks) expect(source, m).toContain(m);
  });

  it("khoảng hiệu lực do tổng hợp thì phải có ghi chú chưa xác minh", () => {
    expect(getPolicy(ID)!.effective_is_derived).toBe(true);
    expect(getPolicy(ID)!.uncertainty_notes.join(" ")).toContain("ngày hiệu lực chung");
  });
});

describe("Mọi bảng", () => {
  it("đủ ô, có bài gốc, link nguồn trùng với bài, hạn không trước ngày phát sinh đơn", () => {
    for (const s of CARRIER_SCHEDULES) {
      expect(getPolicy(s.policy_id)?.source_url, s.id).toBe(s.source_url);
      for (const r of s.rows) expect(r.cells, `${s.id} ${r.carrier}`).toHaveLength(s.dates.length);
    }
    expect(getDeadlineTables(ID)).toHaveLength(4);
    for (const t of DEADLINE_TABLES) {
      expect(getPolicy(t.policy_id)?.source_url, t.id).toBe(t.source_url);
      for (const r of t.rows) {
        expect(r.deadlines, t.id).toHaveLength(t.columns.length);
        expect(t.short_columns, t.id).toHaveLength(t.columns.length);
        for (const d of r.deadlines) expect(d.slice(0, 10) >= r.order_date, `${t.id} ${r.order_date}`).toBe(true);
      }
    }
  });
});

describe("Nhãn hiệu lực", () => {
  const p = { status: "published" as const, effective_from: "2026-12-28", effective_until: "2027-01-12" };
  it.each([
    ["2026-12-27", "upcoming"],
    ["2026-12-28", "active"],
    ["2027-01-12", "active"],
    ["2027-01-13", "ended"],
  ])("ngày %s là %s", (day, state) => expect(effectState(p, day)).toBe(state));

  it("không có ngày hiệu lực thì chưa xác minh; bài bị thay thế giữ nhãn thay thế", () => {
    expect(effectState({ ...p, effective_from: null }, "2027-01-01")).toBe("unverified");
    expect(effectState({ ...p, effective_until: null }, "2030-01-01")).toBe("active");
    expect(effectState({ ...p, status: "superseded" }, "2027-01-01")).toBe("superseded");
  });
});
