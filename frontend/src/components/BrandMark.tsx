/** App logo: a heart (nutrition and care) crossed by a gait/step trace (the eSteps insole). Drawn inline, no network. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id="brand-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b5f7a" />
          <stop offset="1" stopColor="#0f8a7e" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#brand-bg)" />
      <path d="M16 25.5c-5-3.2-8.5-6.6-8.5-10.6a4.5 4.5 0 0 1 8.5-2.1 4.5 4.5 0 0 1 8.5 2.1c0 4-3.5 7.4-8.5 10.6z"
        fill="none" stroke="#fff" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M8.5 16h4.2l1.6-3.2 2.6 6 1.6-2.8h5" fill="none" stroke="#9ff0d6" strokeWidth="1.9"
        strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24.6" cy="7.4" r="2.1" fill="#9ff0d6" />
    </svg>
  );
}
