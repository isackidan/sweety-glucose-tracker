import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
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
function App() {
  const [session, setSession] = useState(null),
    [register, setRegister] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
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
  async function api(path, options = {}) {
    const res = await fetch(`/api${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
    if (res.status === 204) return null;
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401 && session) {
        setSession(null);
        setReports(null);
      }
      throw new Error(data.error || "Request failed.");
    }
    return data;
  }
  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (response.ok) setSession(await response.json());
      })
      .catch(() => setError("Could not restore your session. Please log in."))
      .finally(() => setCheckingSession(false));
  }, []);
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      setSession(null);
      setReports(null);
      reset();
      setMessage("");
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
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
  async function authenticate(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const result = await api(`/auth/${register ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(data),
      });
      setSession({ user: result.user });
      setMessage("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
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
  const notice = (
    <>
      {error && (
        <div role="alert" className="notice error">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="notice">
          {message}
        </div>
      )}
    </>
  );
  if (checkingSession)
    return (
      <main className="auth-card">
        <p role="status">Checking your session…</p>
      </main>
    );
  if (!session)
    return (
      <div className="auth-layout">
        <section className="intro">
          <a className="brand" href="/">
            sweety<span>✳</span>
          </a>
          <div>
            <p className="eyebrow">A LITTLE HABIT. A CLEARER PICTURE.</p>
            <h1>
              Your day,
              <br />
              one reading
              <br />
              at a time.
            </h1>
            <p>
              A simple place to record your glucose readings and look back on
              your days.
            </p>
            <div className="sample">
              <span>YOUR DAILY RHYTHM</span>
              <p>Morning · Breakfast · Lunch · Dinner</p>
              <div className="dots">
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
          </div>
          <small>Made for your everyday routine.</small>
        </section>
        <main className="auth-card">
          <p className="eyebrow">YOUR PERSONAL GLUCOSE JOURNAL</p>
          <h2>{register ? "Start your journal" : "Welcome back"}</h2>
          <p>
            {register
              ? "Create an account to keep your readings together."
              : "Log in to pick up where you left off."}
          </p>
          {notice}
          <form onSubmit={authenticate}>
            {register && (
              <label>
                Name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength="100"
                />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength="254"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength="8"
                autoComplete={register ? "new-password" : "current-password"}
                required
              />
            </label>
            {register && (
              <small>At least 8 characters, at most 72 UTF-8 bytes.</small>
            )}
            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create account" : "Log in"}{" "}
              <span>↗</span>
            </button>
          </form>
          <p className="switch">
            {register ? "Already have an account?" : "New to Sweety?"}{" "}
            <button
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? "Log in" : "Create an account"}
            </button>
          </p>
          <p className="privacy">
            Your readings are visible only in your account.
          </p>
        </main>
      </div>
    );
  return (
    <>
      <header>
        <div className="header-inner">
          <a href="/" className="brand">
            sweety<span>✳</span>
          </a>
          <span className="journal-label">YOUR GLUCOSE JOURNAL</span>
          <div className="account">
            <span>{session.user.name}</span>
            <button onClick={logout} disabled={busy}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="dashboard">
        <div className="page-title">
          <div>
            <p className="eyebrow">A SMALL CHECK-IN</p>
            <h1>How is your day looking?</h1>
            <p>Keep a record. See the bigger picture.</p>
          </div>
          <label className="date-label">
            Selected date
            <input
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
        {notice}
        <div className="daily-grid">
          <section className="panel">
            <div className="section-heading">
              <h2>{editing ? "Edit reading" : "Add a reading"}</h2>
              <span className="tag">mg/dl</span>
            </div>
            <p>Up to four check-ins each day.</p>
            <form onSubmit={save} noValidate>
              {editing && (
                <label>
                  Reading date
                  <input
                    aria-label="Reading date"
                    type="date"
                    max={today}
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </label>
              )}
              <label>
                Time slot
                <select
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
              <label>
                Glucose value
                <div className="value-input">
                  <input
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
              <small>Enter a whole number between 40 and 600.</small>
              <button className="primary" disabled={busy || loading}>
                {busy ? "Saving…" : editing ? "Save changes" : "+ Add reading"}
              </button>
              {editing && (
                <button type="button" className="secondary" onClick={reset}>
                  Cancel edit
                </button>
              )}
            </form>
          </section>
          <section className="panel readings-panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">DAILY JOURNAL</p>
                <h2>{displayDate(date)}</h2>
              </div>
              <span className="tag">
                {reports?.daily.count ?? 0} / 4 readings
              </span>
            </div>
            {loading ? (
              <p role="status">Loading your readings…</p>
            ) : reports ? (
              <>
                <div className="slot-list">
                  {Object.entries(slots).map(([key, label]) => {
                    const reading = reports.daily.readings.find(
                      (r) => r.slot === key,
                    );
                    return (
                      <div className="reading" key={key}>
                        <span className="slot-icon">
                          {key === "morning" ? "☀" : "◷"}
                        </span>
                        <div className="slot-name">
                          <strong>{label}</strong>
                          <small>
                            {reading ? "Recorded" : "No reading yet"}
                          </small>
                        </div>
                        {reading ? (
                          <>
                            <strong className="reading-value">
                              {reading.value}
                              <small> mg/dl</small>
                            </strong>
                            <div className="row-actions">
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
                          <span className="no-value">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {reports.daily.count === 0 && (
                  <p className="empty">
                    A fresh page. Add your first reading for this date.
                  </p>
                )}
                {pendingDelete && (
                  <div
                    className="delete-confirm"
                    role="group"
                    aria-label="Confirm deletion"
                  >
                    <p>Delete this reading?</p>
                    <button
                      className="danger"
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
        <div className="report-heading">
          <div>
            <p className="eyebrow">THE BIGGER PICTURE</p>
            <h2>Your reports</h2>
          </div>
          <span>All values in mg/dl</span>
        </div>
        <div className="reports">
          {[
            ["daily", "Daily"],
            ["monthToDate", "Month to date"],
            ["monthly", "Previous month"],
          ].map(([key, title]) => {
            const report = reports?.[key];
            return (
              <section key={key} className="panel report">
                <h3>{title}</h3>
                <p className="report-range">
                  {report
                    ? report.start === report.end
                      ? displayDate(report.start)
                      : `${displayDate(report.start)} – ${displayDate(report.end)}`
                    : "—"}
                </p>
                {report && report.count > 0 ? (
                  <>
                    <div className="average">
                      <strong>{report.average.toFixed(1)}</strong>
                      <span>Average</span>
                    </div>
                    <dl>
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
                  <p className="empty">
                    {loading
                      ? "Loading…"
                      : "No readings in this period. Your summary will appear here."}
                  </p>
                )}
              </section>
            );
          })}
        </div>
        <footer>
          A little consistency goes a long way.{" "}
          <span>Sweety is a personal record, not medical advice.</span>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
