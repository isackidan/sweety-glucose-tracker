import React from "react";
export const inputClass =
  "mt-2 w-full rounded-lg border border-line bg-white px-3 py-3 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";
export const primaryButton =
  "mt-3 w-full cursor-pointer rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white hover:bg-[#104a43] disabled:opacity-60";
export function Notice({ error, message }) {
  return (
    <>
      {error && (
        <p
          role="alert"
          className="my-3 rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="my-3 rounded-lg bg-sage p-3 text-sm text-ink"
        >
          {message}
        </p>
      )}
    </>
  );
}
