import React from "react";

export default function ReadingList({
  readings,
  slots,
  formatDate,
  busy,
  onEdit,
  onDelete,
}) {
  if (!readings.length)
    return <p className="py-4 text-sm text-muted">No readings to show yet.</p>;
  return (
    <ul className="mt-3 divide-y divide-line">
      {readings.map((reading) => {
        const label = slots[reading.slot];
        return (
          <li
            key={reading.id}
            className="flex flex-wrap items-center gap-3 py-3"
          >
            <div className="min-w-30 flex-1 text-sm">
              <strong>{label}</strong>
              <p className="text-xs text-muted">{formatDate(reading.date)}</p>
            </div>
            <strong>
              {reading.value}{" "}
              <span className="text-xs font-normal text-muted">mg/dl</span>
            </strong>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                aria-label={`Edit ${label} on ${formatDate(reading.date)}`}
                className="min-h-10 rounded-md border border-accent px-3 text-sm font-semibold text-accent hover:bg-sage disabled:opacity-60"
                onClick={() => onEdit(reading)}
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                aria-label={`Delete ${label} on ${formatDate(reading.date)}`}
                className="min-h-10 rounded-md bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                onClick={() => onDelete(reading.id)}
              >
                Delete
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
