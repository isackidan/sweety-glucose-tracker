import React, { useState } from "react";
import { Notice, inputClass, primaryButton } from "../ui.jsx";
export default function AuthForm({
  endpoint,
  title,
  description,
  submitLabel,
  switchLabel,
  onSwitch,
  onSuccess,
  api,
  sessionError,
  signup = false,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const { user } = await api("/auth/" + endpoint, {
        method: "POST",
        body: JSON.stringify(values),
      });
      onSuccess({ user });
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <aside className="flex flex-col justify-between gap-12 bg-sage px-6 py-6 md:px-[12%] md:py-10">
        <a className="text-3xl font-extrabold tracking-tight" href="/">
          sweety <span className="text-[#8c9c53]">✳</span>
        </a>
        <div className="hidden md:block">
          <h1 className="max-w-md text-6xl leading-tight font-semibold tracking-tight">
            Your day, one reading at a time.
          </h1>
          <p className="mt-4 max-w-xs text-muted">
            A simple place to record your glucose readings and look back on your
            days.
          </p>
        </div>
        <div className="hidden md:block" aria-hidden="true" />
      </aside>
      <main className="mx-auto w-full max-w-md self-center px-6 py-10">
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        <p className="mt-2 text-sm text-muted">{description}</p>
        <Notice error={error || sessionError} />
        <form className="mt-6 space-y-4" onSubmit={submit}>
          {signup && (
            <label className="block text-sm font-semibold">
              Name
              <input
                className={inputClass}
                name="name"
                autoComplete="name"
                required
                maxLength={100}
              />
            </label>
          )}
          <label className="block text-sm font-semibold">
            Email address
            <input
              className={inputClass}
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label className="block text-sm font-semibold">
            Password
            <input
              className={inputClass}
              name="password"
              type="password"
              minLength={signup ? 8 : undefined}
              autoComplete={signup ? "new-password" : "current-password"}
              required
            />
          </label>
          {signup && (
            <p className="text-xs text-muted">
              At least 8 characters, at most 72 UTF-8 bytes.
            </p>
          )}
          <button className={primaryButton} disabled={busy}>
            {busy ? "Please wait…" : submitLabel}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-muted">
          {signup ? "Already have an account?" : "New to Sweety?"}{" "}
          <button
            className="font-semibold text-accent hover:underline"
            onClick={onSwitch}
            disabled={busy}
          >
            {switchLabel}
          </button>
        </p>
      </main>
    </div>
  );
}
