import "./rainLight.css";

const lamps = [
  ["shade", "柔光", "M4 12a8 8 0 0 0 15 4 9 9 0 0 1-10-12A8 8 0 0 0 4 12Z"],
  ["natural", "原景", "M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16Zm0 0v16"],
  [
    "glow",
    "暖光",
    "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0Z",
  ],
] as const;
export type Lamp = (typeof lamps)[number][0];
export type Lighting = { level: Lamp; choose: (v: Lamp) => void };
export function RainLight({ level, choose }: Lighting) {
  return (
    <section className="ozRainLight">
      <strong>雨窗反光</strong>
      <div role="group" aria-label="雨窗反光">
        {lamps.map(([value, label, path]) => (
          <button
            key={value}
            type="button"
            aria-pressed={level === value}
            onClick={() => choose(value)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
            {label}
          </button>
        ))}
      </div>
      <p>只调窗光。翻看工牌或票背时，反光会自动收暗。</p>
    </section>
  );
}
