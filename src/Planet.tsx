// Isolines of an invented landscape, clipped to a circular planet.
function terrain(x: number, y: number) {
  return (
    Math.sin(x * 0.027 + y * 0.011) +
    0.85 * Math.sin(y * 0.034 - x * 0.012) +
    0.48 * Math.cos(x * 0.046 + y * 0.032) +
    0.25 * Math.sin(y * 0.066 - x * 0.021) +
    x * 0.007
  );
}
function atlas() {
  let d = "";
  const s = 4;
  for (let y = -112; y < 112; y += s)
    for (let x = -112; x < 112; x += s) {
      const pts = [
          [x, y],
          [x + s, y],
          [x + s, y + s],
          [x, y + s],
        ],
        v = pts.map(([a, b]) => terrain(a, b));
      for (let i = Math.ceil(Math.min(...v) * 12); i <= Math.max(...v) * 12; i++) {
        const h = i / 12,
          xy = [];
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          if (v[j] < h !== v[k] < h) {
            const f = (h - v[j]) / (v[k] - v[j]);
            xy.push(
              [pts[j][0] + f * (pts[k][0] - pts[j][0]), pts[j][1] + f * (pts[k][1] - pts[j][1])]
                .map((n) => n.toFixed(1))
                .join(","),
            );
          }
        }
        for (let a = 1; a < xy.length; a += 2) d += `M${xy[a - 1]}L${xy[a]}`;
      }
    }
  return d;
}
const lines = atlas();
export default function Planet({closeUp=false}:{closeUp?:boolean}) {
  return (
    <svg aria-hidden="true" className="planet" viewBox={closeUp?'128 39 218 218':'0 0 460 298'}>
      <defs>
        <clipPath id="globe">
          <circle r="100" />
        </clipPath>
        <radialGradient id="land" cx="35%" cy="26%" r="83%">
          <stop stopColor="#84aa90" />
          <stop offset=".62" stopColor="#436c56" />
          <stop offset="1" stopColor="#1c4036" />
        </radialGradient>
      </defs>
      <g fill="#a9c5b0">
        {Array.from({ length: 47 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 47.7 + 9) % 457}
            cy={(i * i * 14.7 + 5) % 293}
            r={i % 4 === 0 ? 1.3 : 0.65}
          />
        ))}
      </g>
      <g stroke="#98b39d" fill="none" opacity=".5" strokeWidth=".8">
        <ellipse cx="236" cy="153" rx="184" ry="61" transform="rotate(-19 236 153)" />
        <ellipse
          cx="236"
          cy="153"
          rx="149"
          ry="111"
          strokeDasharray="2 7"
          transform="rotate(-24 236 153)"
        />
      </g>
      <g transform="translate(237 148)">
        <circle r="100" fill="url(#land)" stroke="#9ab59d" strokeWidth="1.2" />
        <g clipPath="url(#globe)">
          <path d={lines} stroke="#d2e1bf" strokeWidth=".85" opacity=".86" fill="none" />
        </g>
      </g>
      <path d="M62 198c36 40 238 7 340-71" fill="none" stroke="#aec7ac" strokeWidth=".9" />
      <circle cx="383" cy="83" r="5" fill="#d1ddbb" />
      <circle cx="92" cy="201" r="3" fill="#b6d4ba" />
      <g stroke="#d1dfc4">
        <path d="M92 64v9m-4.5-4.5h9M369 208v12m-6-6h12" />
      </g>
    </svg>
  );
}
