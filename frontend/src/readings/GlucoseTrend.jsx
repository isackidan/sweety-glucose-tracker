import React, { useEffect, useRef } from "react";

const dayNumber = (date) => Date.parse(date + "T00:00:00Z") / 86400000;

export default function GlucoseTrend({ report, formatDate }) {
  const canvas = useRef(null);
  const points = report.trend ?? [];

  useEffect(() => {
    if (!canvas.current) return;

    const element = canvas.current;
    function draw() {
      const width = element.clientWidth;
      const height = 200;
      const scale = window.devicePixelRatio || 1;
      element.width = width * scale;
      element.height = height * scale;
      const ctx = element.getContext("2d");
      ctx.scale(scale, scale);
      const left = 39;
      const right = width - 12;
      const top = 15;
      const bottom = height - 30;
      const values = points.map((point) => point.average);
      const low = Math.floor((Math.min(...values) - 1) / 10) * 10;
      const high = Math.ceil((Math.max(...values) + 1) / 10) * 10;
      const start = dayNumber(report.start);
      const span = dayNumber(report.end) - start;
      const x = (date) =>
        span
          ? left + ((dayNumber(date) - start) / span) * (right - left)
          : (left + right) / 2;
      const y = (value) =>
        bottom - ((value - low) / (high - low)) * (bottom - top);

      ctx.font = "12px system-ui";
      ctx.fillStyle = "#566d62";
      ctx.strokeStyle = "#dfe6dc";
      for (const value of [low, (low + high) / 2, high]) {
        ctx.fillText(String(value), 3, y(value) + 4);
        ctx.beginPath();
        ctx.moveTo(left, y(value));
        ctx.lineTo(right, y(value));
        ctx.stroke();
      }

      const label = (date) => formatDate(date).split(" ").slice(0, 2).join(" ");
      ctx.fillText(label(report.start), left, height - 7);
      if (span) {
        ctx.textAlign = "right";
        ctx.fillText(label(report.end), right, height - 7);
      }
      ctx.strokeStyle = ctx.fillStyle = "#155d54";
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((point, index) => {
        const pointX = x(point.date),
          pointY = y(point.average);
        if (index === 0) ctx.moveTo(pointX, pointY);
        else ctx.lineTo(pointX, pointY);
      });
      ctx.stroke();
      for (const point of points) {
        ctx.beginPath();
        ctx.arc(x(point.date), y(point.average), 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element.parentElement);
    return () => observer.disconnect();
  }, [points, report.start, report.end, formatDate]);

  return (
    <section className="mt-4 rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h3 className="text-lg font-bold">Month-to-date glucose trend</h3>
      <p className="mt-1 text-sm text-muted">
        Each dot is the average for a day with readings, in mg/dl.
      </p>
      {points.length ? (
        <>
          <div className="mt-4">
            <canvas
              ref={canvas}
              className="block h-[200px] w-full"
              aria-hidden="true"
            />
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-semibold text-accent">
              View daily averages
            </summary>
            <table className="mt-2 w-full text-left">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Average (mg/dl)</th>
                  <th scope="col">Readings</th>
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.date} className="border-t border-line">
                    <td className="py-1">{formatDate(point.date)}</td>
                    <td>{point.average.toFixed(1)}</td>
                    <td>{point.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted">
          Add a reading this month to see your trend.
        </p>
      )}
    </section>
  );
}
