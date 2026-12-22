// Bản in A4 để dán ở kho: 2 trang, dùng ký hiệu và chữ đậm nên in đen trắng vẫn đọc được.
// Kiểu trang giấy nằm ở .a4 trong globals.css.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { deadlineText } from "@/components/deadline-table";
import { PrintButton, PrintDate } from "@/components/print-controls";
import { getCarrierSchedules, getDeadlineTables, getPolicies, getPolicy, getReminders } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { CARRIER_STATUS, PLATFORM_LABEL } from "@/lib/labels";
import type { CarrierSchedule, DeadlineTable, PublishedPolicy } from "@/lib/types";

export const dynamicParams = false;

/** Chỉ bài có lịch hãng vận chuyển mới có bản in. */
export function generateStaticParams() {
  return getPolicies()
    .filter((p) => getCarrierSchedules(p.id).length > 0)
    .map(({ id }) => ({ id }));
}

export const metadata: Metadata = { title: "Bản in A4" };

const dayMonth = (d: string) => formatDate(d).slice(0, 5);

function Sheet({ policy, page, children }: { policy: PublishedPolicy; page: 1 | 2; children: ReactNode }) {
  return (
    <section className="a4" aria-label={`Trang ${page}`}>
      <header>
        <div>
          <h2>{policy.title}</h2>
          <p>
            {PLATFORM_LABEL[policy.platform]} · Kho HN · Áp dụng {formatDate(policy.effective_from)}
            {policy.effective_until && ` – ${formatDate(policy.effective_until)}`}
            {policy.effective_is_derived && "*"}
          </p>
        </div>
        <p className="a4-right">
          <PrintDate />
          <br />
          Bài đăng {formatDate(policy.published_at)}
        </p>
      </header>
      {children}
      <footer>
        <p>
          Tóm tắt từ bài gốc: {policy.source_url.replace("https://", "")}. Khi cần quyết định quan trọng, đối chiếu bài
          gốc.
          {policy.effective_is_derived && (
            <>
              <br />* Khoảng ngày được tổng hợp từ các bảng, bài gốc không ghi chung.
            </>
          )}
        </p>
        <p className="a4-right">Trang {page}/2</p>
      </footer>
    </section>
  );
}

function CarrierGrid({ schedules }: { schedules: CarrierSchedule[] }) {
  const columns = schedules.flatMap((s) => s.dates.map((date, i) => ({ s, date, i })));
  const carriers = [...new Set(schedules.flatMap((s) => s.rows.map((r) => r.carrier)))];
  const notes: string[] = [];
  const rows = carriers.map((carrier) => ({
    carrier,
    cells: columns.map(({ s, date, i }) => {
      const row = s.rows.find((r) => r.carrier === carrier);
      const note = row?.cell_notes?.[date];
      if (note) notes.push(`${carrier} ${dayMonth(date)}: ${note}`);
      return { status: row?.cells[i], mark: note ? notes.length : null };
    }),
  }));
  return (
    <>
      <table>
        <thead>
          <tr>
            <th scope="col">Hãng</th>
            {columns.map(({ s, date }) => (
              <th key={s.id + date} scope="col">
                {dayMonth(date)} {s.kind === "post_office" ? "bưu cục" : "lấy-giao"}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ carrier, cells }) => (
            <tr key={carrier}>
              <th scope="row">{carrier}</th>
              {cells.map(({ status, mark }, i) => (
                <td key={columns[i].s.id + columns[i].date} className={status === "off" ? "a4-off" : undefined}>
                  {status ? CARRIER_STATUS[status].symbol : "–"}
                  {status === "off" && <span className="a4-word"> NGHỈ</span>}
                  {mark && <sup>{mark}</sup>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="a4-note">
        ✕ nghỉ · △ hoạt động, hạn chế nhân sự · ✓ bình thường
        {notes.map((n, i) => (
          <span key={n}>
            {" "}
            · <sup>{i + 1}</sup> {n}
          </span>
        ))}
      </p>
    </>
  );
}

function DeadlineGrid({ table }: { table: DeadlineTable }) {
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">Đơn phát sinh</th>
          {table.columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((r) => (
          <tr key={`${r.order_date} ${r.order_time}`}>
            <th scope="row">
              {dayMonth(r.order_date)} {r.order_time?.toLowerCase()}
            </th>
            {r.deadlines.map((d, i) => (
              <td key={table.columns[i]} className={i === 0 && d.slice(0, 10) > table.holiday ? "a4-moved" : undefined}>
                {deadlineText(d)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function PrintPage({ params }: PageProps<"/lich-van-hanh/in/[id]">) {
  const { id } = await params;
  const policy = getPolicy(id);
  if (!policy) notFound();
  // Bảng một cột (mốc giao hàng nhanh) đã nằm trong "Mốc khác".
  const [main, ...others] = getDeadlineTables(id).filter((t) => t.columns.length > 1);
  const reminders = getReminders(id);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link
            href="/lich-van-hanh"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-teal-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Quay lại Lịch vận hành
          </Link>
          <h1 className="mt-1 text-xl text-slate-900">Bản in A4</h1>
          <p className="text-sm text-slate-600">
            2 trang. Kho không dùng Hàng cồng kềnh và Tự vận chuyển thì chọn in trang 1.
          </p>
        </div>
        <PrintButton />
      </div>

      <div className="a4-stack">
        <Sheet policy={policy} page={1}>
          <h3>1. Đơn vị vận chuyển (lấy/giao/trả) và bưu cục</h3>
          <CarrierGrid schedules={getCarrierSchedules(id)} />
          {main && (
            <>
              <h3>2. {main.title}</h3>
              <DeadlineGrid table={main} />
              <p className="a4-note">Ô đậm: hạn bàn giao rơi vào sau ngày lễ {dayMonth(main.holiday)}.</p>
            </>
          )}
          <h3>3. Mốc khác</h3>
          <ul>
            {policy.print_notes?.map((n) => <li key={n}>{n}</li>)}
            {others.length > 0 && <li>Hàng cồng kềnh và tự vận chuyển: xem trang 2.</li>}
          </ul>
        </Sheet>

        <Sheet policy={policy} page={2}>
          {others.map((t, i) => (
            <div key={t.id}>
              <h3>
                {i + 4}. {t.title}
              </h3>
              <DeadlineGrid table={t} />
              <p className="a4-note">Ô đậm: hạn bàn giao rơi vào sau ngày lễ {dayMonth(t.holiday)}.</p>
            </div>
          ))}
          {reminders.length > 0 && (
            <>
              <h3>{others.length + 4}. Cần nhớ cho kho</h3>
              <ul>
                {reminders.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </>
          )}
          {policy.uncertainty_notes.length > 0 && (
            <>
              <h3>Điểm chưa xác minh</h3>
              <ul>
                {policy.uncertainty_notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </>
          )}
        </Sheet>
      </div>
    </>
  );
}
