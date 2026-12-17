import React, { useEffect, useState } from "react";
import { inputClass, Notice } from "../ui.jsx";

const formatMonth = (month) =>
  new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01T00:00:00Z"));

export default function ReportHistory({ api, today, revision }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selection, setSelection] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const current = today.slice(0, 7);

  useEffect(() => {
    if (!selection) return;
    const controller = new AbortController();
    setLoading(true);
    setReport(null);
    setError("");
    const params = new URLSearchParams(selection);
    api(`/reports/history?${params}`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setReport(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selection, revision]);

  return (
    <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-8 print:max-w-none print:p-0">
      <div className="rounded-2xl border border-line bg-white p-5 sm:p-6 print:border-0">
        <h2 className="text-2xl font-bold print:hidden">Report history</h2>
        <form
          className="mt-4 flex flex-wrap items-end gap-4 print:hidden"
          onSubmit={(event) => {
            event.preventDefault();
            setSelection({ from: from || current, to: to || current });
          }}
        >
          <label className="text-sm font-semibold">
            From month
            <input
              className={inputClass}
              type="month"
              value={from || current}
              max={to || current}
              onChange={(e) => setFrom(e.target.value)}
              required
            />
          </label>
          <label className="text-sm font-semibold">
            To month
            <input
              className={inputClass}
              type="month"
              value={to || current}
              min={from || undefined}
              max={current}
              onChange={(e) => setTo(e.target.value)}
              required
            />
          </label>
          <button
            className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white"
            type="submit"
          >
            View report
          </button>
        </form>
        <Notice error={error} />
        {loading && (
          <p className="mt-4 text-sm text-muted" role="status">
            Loading monthly reports…
          </p>
        )}
        {report && (
          <div className="mt-5 print:mt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold">Sweety monthly report</h3>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-10 rounded-lg border border-accent px-3 font-semibold text-accent print:hidden"
              >
                Print / Save PDF
              </button>
            </div>
            <p className="mt-1 text-sm text-muted">
              {formatMonth(report.from)} – {formatMonth(report.to)} · mg/dl
            </p>
            {!report.months.some((month) => month.count) && (
              <p className="mt-3 text-sm text-muted">
                No readings in this period.
              </p>
            )}
            <div className="overflow-x-auto print:overflow-visible">
              <table className="mt-3 w-full text-sm">
                <thead className="bg-sage">
                  <tr>
                    {["Month", "Readings", "Lowest", "Highest", "Average"].map(
                      (label) => (
                        <th scope="col" key={label} className="p-2 text-left">
                          {label}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {report.months.map((month) => (
                    <tr
                      key={month.month}
                      className="break-inside-avoid border-t border-line"
                    >
                      <th scope="row" className="p-2 text-left font-medium">
                        {formatMonth(month.month)}
                      </th>
                      <td className="p-2">{month.count}</td>
                      <td className="p-2">{month.lowest ?? "—"}</td>
                      <td className="p-2">{month.highest ?? "—"}</td>
                      <td className="p-2">
                        {month.average?.toFixed(1) ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
