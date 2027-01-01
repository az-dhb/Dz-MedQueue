const floats = [
  "left-[8%] top-[42%]",
  "right-[10%] top-[12%]",
  "left-[45%] top-[30%]",
  "right-[18%] top-[48%]",
];

export default function DoctorScene({ register }) {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      {floats.map((pos, i) => (
        <span
          key={pos}
          style={{ animationDelay: `-${i * 1.7}s` }}
          className={`absolute ${pos} animate-float motion-reduce:animate-none text-cyan-300/40`}
        >
          {i % 2 ? (
            <span className="block text-4xl font-light">+</span>
          ) : (
            <span className="block h-4 w-10 rotate-45 rounded-full bg-linear-to-r from-cyan-300/60 from-50% to-white/50 to-50%" />
          )}
        </span>
      ))}
      <div
        className={`absolute bottom-0 h-[62%] aspect-[22/30] transition-[left] duration-1000 ease-in-out motion-reduce:transition-none lg:h-[58%] ${register ? "left-[62%] lg:left-[54%]" : "left-[4%]"}`}
      >
        <div
          className={`h-full transition-transform duration-700 delay-150 ease-in-out motion-reduce:transition-none ${register ? "-scale-x-100" : ""}`}
        >
          <div key={String(register)} className="h-full animate-walk motion-reduce:animate-none">
            <svg viewBox="0 0 220 300" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="beam">
                  <stop offset="0" stopColor="#a5f3fc" stopOpacity=".75" />
                  <stop offset="1" stopColor="#a5f3fc" stopOpacity="0" />
                </linearGradient>
              </defs>
              <ellipse cx="100" cy="292" rx="70" ry="8" fill="#000" opacity=".25" />
              <path
                d="M80 215L72 284M118 215l10 69"
                stroke="#1e3a5f"
                strokeWidth="22"
                strokeLinecap="round"
              />
              <path
                d="M72 287h18M128 287h18"
                stroke="#e2e8f0"
                strokeWidth="13"
                strokeLinecap="round"
              />
              <g className="animate-breathe motion-reduce:animate-none">
                <path d="M58 132q42-26 84 0l10 100H48z" fill="#fff" />
                <path d="M83 122l17 42 17-42z" fill="#22d3ee" />
                <path
                  d="M84 124q-22 55 12 60M116 124q16 35 0 48"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="4"
                />
                <circle cx="116" cy="176" r="7" fill="#94a3b8" />
                <path d="M62 138l-12 62" stroke="#e2e8f0" strokeWidth="20" strokeLinecap="round" />
                <circle cx="49" cy="208" r="9" fill="#f1b48c" />
                <rect x="91" y="105" width="18" height="22" fill="#e29e76" />
                <circle cx="102" cy="77" r="38" fill="#f6c09a" />
                <path d="M63 82Q55 34 103 36q43 0 38 35-36 2-50-20-6 20-28 31z" fill="#243049" />
                <g className="origin-[105px_76px] animate-sweep motion-reduce:animate-none">
                  <circle cx="114" cy="78" r="3.5" fill="#243049" />
                  <circle cx="132" cy="78" r="3.5" fill="#243049" />
                </g>
                <path
                  d="M113 96q9 7 18 0"
                  fill="none"
                  stroke="#9a4f38"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <g className="origin-[134px_143px] animate-sweep motion-reduce:animate-none">
                  <path
                    d="M186 160L390 92v168z"
                    fill="url(#beam)"
                    className="animate-pulse motion-reduce:animate-none"
                  />
                  <path
                    d="M134 143l18 40 25-11"
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="20"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <rect
                    x="164"
                    y="162"
                    width="27"
                    height="15"
                    rx="4"
                    fill="#475569"
                    transform="rotate(-10 177 170)"
                  />
                  <circle cx="171" cy="174" r="9" fill="#f6c09a" />
                </g>
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
