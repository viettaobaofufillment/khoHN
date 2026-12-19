// So sánh hai phiên bản văn bản: phần bị xóa tô đỏ, phần thêm mới tô xanh.
import { diffWords } from "@/lib/diff";

export function DiffView({ oldText, newText }: { oldText: string; newText: string }) {
  const changes = diffWords(oldText, newText);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Phiên bản trước</div>
        <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-200">
          {changes
            .filter((c) => !c.added)
            .map((c, i) =>
              c.removed && c.value.trim() ? (
                <del key={i} className="rounded bg-red-100 px-0.5 text-red-800 decoration-red-400">
                  {c.value}
                </del>
              ) : (
                <span key={i}>{c.value}</span>
              ),
            )}
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Phiên bản mới</div>
        <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 ring-1 ring-inset ring-slate-200">
          {changes
            .filter((c) => !c.removed)
            .map((c, i) =>
              c.added && c.value.trim() ? (
                <ins key={i} className="rounded bg-emerald-100 px-0.5 text-emerald-900 no-underline">
                  {c.value}
                </ins>
              ) : (
                <span key={i}>{c.value}</span>
              ),
            )}
        </div>
      </div>
    </div>
  );
}
