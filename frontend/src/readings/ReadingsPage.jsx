import GlucoseTrend from "./GlucoseTrend.jsx";
import React, { useEffect, useState } from "react";
import { Notice, inputClass, primaryButton } from "../ui.jsx";
const slots = {
  morning: "Morning (fasting)",
  after_breakfast: "After breakfast",
  after_lunch: "After lunch",
  after_dinner: "After dinner",
};
const localToday = () => new Date().toLocaleDateString("en-CA");
const displayDate = (d) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export default function ReadingsPage({
  session,
  api,
  onLogout,
  signingOut,
  sessionError,
}) {
  const [date, setDate] = useState(localToday),
    [today, setToday] = useState(localToday);
  const [reports, setReports] = useState(null),
    [loading, setLoading] = useState(false),
    [refresh, setRefresh] = useState(0);
  const [form, setForm] = useState({ slot: "morning", value: "" }),
    [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.today) {
          setToday(d.today);
          setDate(d.today);
        }
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setLoading(true);
    setReports(null);
    setError("");
    api(`/reports?date=${encodeURIComponent(date)}`, {
      signal: controller.signal,
    })
      .then(setReports)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [session, date, refresh]);
  const reset = () => {
    setEditing(null);
    setForm({ slot: "morning", value: "" });
    setPendingDelete(null);
  };
  async function save(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (form.value.trim() === "") {
      setError("Please enter a glucose value.");
      return;
    }
    const value = Number(form.value);
    if (!Number.isInteger(value) || value < 40 || value > 600) {
      setError("Value must be between 40 and 600 mg/dl.");
      return;
    }
    const readingDate = editing ? form.date : date;
    if (!readingDate) {
      setError("Please enter a valid date.");
      return;
    }
    if (readingDate > today) {
      setError("Date cannot be in the future.");
      return;
    }
    setBusy(true);
    try {
      await api(`/readings${editing ? `/${editing}` : ""}`, {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({ date: readingDate, slot: form.slot, value }),
      });
      setMessage(editing ? "Reading updated." : "Reading added.");
      reset();
      setDate(readingDate);
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/readings/${id}`, { method: "DELETE" });
      reset();
      setMessage("Reading deleted.");
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-5 px-5 py-4 sm:px-8">
          <a
            href="/"
            className="text-3xl font-extrabold tracking-tight text-ink [&>span]:ml-1 [&>span]:text-[#8c9c53]"
          >
            sweety<span>✳</span>
          </a>
          <span className="hidden text-xs tracking-widest text-muted sm:inline">
            YOUR GLUCOSE JOURNAL
          </span>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span>{session.user.name}</span>
            <button
              onClick={onLogout}
              className="rounded-lg border border-line px-3 py-2 font-semibold text-accent hover:bg-sage"
              disabled={busy || signingOut}
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between [&_h1]:mb-2 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_p]:text-muted">
          <div>
            <p className="mb-2 text-[11px] font-bold tracking-widest text-muted">
              A SMALL CHECK-IN
            </p>
            <h1>How is your day looking?</h1>
            <p>Keep a record. See the bigger picture.</p>
          </div>
          <label className="block text-sm font-semibold sm:w-48">
            Selected date
            <input
              className={inputClass}
              aria-label="Selected date"
              type="date"
              value={date}
              max={today}
              required
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                  reset();
                  setMessage("");
                }
              }}
            />
          </label>
        </div>
        <Notice error={error || sessionError} message={message} />
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 [&_h2]:text-xl [&_h2]:font-bold">
              <h2>{editing ? "Edit reading" : "Add a reading"}</h2>
              <span className="shrink-0 rounded-md bg-sage px-2 py-1 text-xs text-muted">
                mg/dl
              </span>
            </div>
            <p>Up to four check-ins each day.</p>
            <form className="mt-5 space-y-4" onSubmit={save} noValidate>
              {editing && (
                <label className="block text-sm font-semibold">
                  Reading date
                  <input
                    className={inputClass}
                    aria-label="Reading date"
                    type="date"
                    max={today}
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </label>
              )}
              <label className="block text-sm font-semibold">
                Time slot
                <select
                  className={inputClass}
                  value={form.slot}
                  onChange={(e) => setForm({ ...form, slot: e.target.value })}
                >
                  {Object.entries(slots).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Glucose value
                <div className="relative [&>span]:pointer-events-none [&>span]:absolute [&>span]:top-5 [&>span]:right-8 [&>span]:text-xs [&>span]:text-muted">
                  <input
                    className={inputClass}
                    aria-label="Glucose value"
                    type="number"
                    inputMode="numeric"
                    min="40"
                    max="600"
                    step="1"
                    placeholder="e.g. 110"
                    value={form.value}
                    onChange={(e) =>
                      setForm({ ...form, value: e.target.value })
                    }
                  />
                  <span>mg/dl</span>
                </div>
              </label>
              <small className="text-muted">
                Enter a whole number between 40 and 600.
              </small>
              <button className={primaryButton} disabled={busy || loading}>
                {busy ? "Saving…" : editing ? "Save changes" : "+ Add reading"}
              </button>
              {editing && (
                <button
                  type="button"
                  className="mt-2 w-full rounded-lg p-2 text-sm font-semibold text-accent hover:bg-sage"
                  onClick={reset}
                >
                  Cancel edit
                </button>
              )}
            </form>
          </section>
          <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 [&_h2]:text-xl [&_h2]:font-bold">
              <div>
                <p className="mb-2 text-[11px] font-bold tracking-widest text-muted">
                  DAILY JOURNAL
                </p>
                <h2>{displayDate(date)}</h2>
              </div>
              <span className="shrink-0 rounded-md bg-sage px-2 py-1 text-xs text-muted">
                {reports?.daily.count ?? 0} / 4 readings
              </span>
            </div>
            {loading ? (
              <p role="status">Loading your readings…</p>
            ) : reports ? (
              <>
                <div className="mt-4 divide-y divide-line">
                  {Object.entries(slots).map(([key, label]) => {
                    const reading = reports.daily.readings.find(
                      (r) => r.slot === key,
                    );
                    return (
                      <div
                        className="flex min-h-18 items-center gap-3 py-2"
                        key={key}
                      >
                        <span className="hidden size-8 shrink-0 place-items-center rounded-full bg-sage text-muted sm:grid">
                          {key === "morning" ? "☀" : "◷"}
                        </span>
                        <div className="flex-1 text-sm [&>small]:block [&>small]:text-xs [&>small]:text-muted">
                          <strong>{label}</strong>
                          <small>
                            {reading ? "Recorded" : "No reading yet"}
                          </small>
                        </div>
                        {reading ? (
                          <>
                            <strong className="shrink-0 text-xl [&>small]:text-[10px] [&>small]:font-normal [&>small]:text-muted">
                              {reading.value}
                              <small> mg/dl</small>
                            </strong>
                            <div className="flex flex-col text-xs font-semibold text-accent [&>button]:rounded [&>button]:px-1 [&>button]:py-1 [&>button]:hover:underline">
                              <button
                                aria-label={`Edit ${label}`}
                                disabled={busy}
                                onClick={() => {
                                  setEditing(reading.id);
                                  setForm({
                                    date: reading.date,
                                    slot: reading.slot,
                                    value: String(reading.value),
                                  });
                                  setError("");
                                  setMessage("");
                                  setPendingDelete(null);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                aria-label={`Delete ${label}`}
                                disabled={busy}
                                onClick={() => setPendingDelete(reading.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {reports.daily.count === 0 && (
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    A fresh page. Add your first reading for this date.
                  </p>
                )}
                {pendingDelete && (
                  <div
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm [&>button]:mr-3 [&>button]:mt-2"
                    role="group"
                    aria-label="Confirm deletion"
                  >
                    <p>Delete this reading?</p>
                    <button
                      className="font-semibold text-red-800"
                      disabled={busy}
                      onClick={() => remove(pendingDelete)}
                    >
                      Yes, delete
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => setPendingDelete(null)}
                    >
                      Keep reading
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p>
                Readings could not be loaded.{" "}
                <button onClick={() => setRefresh((n) => n + 1)}>
                  Try again
                </button>
              </p>
            )}
          </section>
        </div>
        <div className="mt-9 mb-4 flex items-end justify-between gap-3 [&_h2]:text-2xl [&_h2]:font-bold [&>span]:text-xs [&>span]:text-muted">
          <div>
            <p className="mb-2 text-[11px] font-bold tracking-widest text-muted">
              THE BIGGER PICTURE
            </p>
            <h2>Your reports</h2>
          </div>
          <span>All values in mg/dl</span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["daily", "Daily"],
            ["monthToDate", "Month to date"],
            ["monthly", "Previous month"],
          ].map(([key, title]) => {
            const report = reports?.[key];
            return (
              <section
                key={key}
                className="rounded-2xl border border-line bg-white p-5 sm:p-6 [&>h3]:text-lg [&>h3]:font-bold"
              >
                <h3>{title}</h3>
                <p className="mt-1 text-xs text-muted">
                  {report
                    ? report.start === report.end
                      ? displayDate(report.start)
                      : `${displayDate(report.start)} – ${displayDate(report.end)}`
                    : "—"}
                </p>
                {report && report.count > 0 ? (
                  <>
                    <div className="mt-4 flex items-baseline gap-3 text-xs text-muted [&>strong]:text-4xl [&>strong]:font-semibold [&>strong]:tracking-tight [&>strong]:text-accent">
                      <strong>{report.average.toFixed(1)}</strong>
                      <span>Average</span>
                    </div>
                    <dl className="mt-4 flex justify-between gap-2 border-t border-line pt-3 [&_dt]:text-xs [&_dt]:text-muted [&_dd]:mt-1 [&_dd]:font-semibold">
                      <div>
                        <dt>Lowest</dt>
                        <dd>{report.lowest}</dd>
                      </div>
                      <div>
                        <dt>Highest</dt>
                        <dd>{report.highest}</dd>
                      </div>
                      <div>
                        <dt>Readings</dt>
                        <dd>{report.count}</dd>
                      </div>
                    </dl>
                  </>
                ) : (
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    {loading
                      ? "Loading…"
                      : "No readings in this period. Your summary will appear here."}
                  </p>
                )}
              </section>
            );
          })}
        </div>
        {reports && (
          <GlucoseTrend report={reports.monthToDate} formatDate={displayDate} />
        )}
        <footer className="mt-8 flex flex-wrap justify-between gap-2 text-xs text-muted">
          A little consistency goes a long way.{" "}
          <span>Sweety is a personal record, not medical advice.</span>
        </footer>
      </main>
    </>
  );
}
