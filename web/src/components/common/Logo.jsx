/**
 * App icon: one bill torn into three strips, each person's share.
 * Fixed colours on its own cream tile (like any app icon), so it reads the same in light and dark mode.
 * Same drawing as public/favicon.svg and docs/logo.svg.
 */
export default function Logo({ size = 40, title }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
    >
      <rect className="logo-tile" width="128" height="128" rx="28" fill="#EFE8DE" />
      <path d="M28 44l5.5-5 5.5 5 5.5-5 5.5 5V98H28z" fill="#23211E" />
      <path d="M54 36l5.5-5 5.5 5 5.5-5 5.5 5V90H54z" fill="#A6402A" />
      <path d="M80 48l5.5-5 5.5 5 5.5-5 5.5 5V102H80z" fill="#8C7B68" />
      <rect x="33" y="56" width="12" height="3.5" rx="1.75" fill="#EFE8DE" />
      <rect x="33" y="64" width="8" height="3.5" rx="1.75" fill="#EFE8DE" />
      <rect x="59" y="48" width="12" height="3.5" rx="1.75" fill="#EFE8DE" />
      <rect x="59" y="56" width="8" height="3.5" rx="1.75" fill="#EFE8DE" />
      <rect x="85" y="60" width="12" height="3.5" rx="1.75" fill="#EFE8DE" />
      <rect x="85" y="68" width="8" height="3.5" rx="1.75" fill="#EFE8DE" />
    </svg>
  );
}
