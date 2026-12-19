import React from 'react'

// One 24px grid, soft corners and open silhouettes across the study workspace.
const drawings = {
  logo: (
    <>
      <path d="M3.5 5.5h4a6 6 0 0 1 4.5 2 6 6 0 0 1 4.5-2h4v13h-4a6 6 0 0 0-4.5 2 6 6 0 0 0-4.5-2h-4z" />
      <path d="M12 7.5v13M7 10h2m-2 4h2m6-3 1.5 1.5L19 9" />
    </>
  ),
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="9" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="5" rx="1.5" />
      <rect x="3.5" y="15.5" width="7" height="5" rx="1.5" />
      <path d="M14 20.5v-5m3 5v-9m3 9v-7" />
    </>
  ),
  questions: (
    <>
      <rect x="5" y="3.5" width="15.5" height="17" rx="2" />
      <path d="m2.5 9 2 2 3.5-4M10.5 8h6m-6 5h6m-9 4h9" />
    </>
  ),
  exam: (
    <>
      <path d="M8 5H5.5A1.5 1.5 0 0 0 4 6.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V6.5A1.5 1.5 0 0 0 18.5 5H16" />
      <rect x="8" y="2.5" width="8" height="5" rx="1.5" />
      <path d="m8 14 2.5 2.5L16 11" />
    </>
  ),
  explore: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5zM12 2v2m8 8h2M12 20v2M2 12h2" />
    </>
  ),
  notebook: (
    <>
      <path d="M7 3.5h11a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM9 3.5v17M3 8h4m-4 8h4m5-8h5m-5 4h5m-5 4h3" />
    </>
  ),
  cards: (
    <>
      <path d="m7 3 12 2a2 2 0 0 1 1.5 2.3L19 15" />
      <rect x="3.5" y="7" width="13" height="14" rx="2" />
      <path d="m8 14 1.5 1.5L13 12" />
    </>
  ),
  saved: (
    <>
      <path d="M6 4.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16L12 17l-6 3.5zM9 8h6" />
    </>
  ),
  progress: (
    <>
      <path d="M4 4v16h16M8 15l4-5 4 2 4-7m-4 0h4v4" />
    </>
  ),
  math: (
    <>
      <rect x="4.5" y="3" width="15" height="18" rx="2" />
      <path d="M8 7h8M8 12h2m-1-1v2m5-1h2m-8 5h2m4-1h2m-2 2h2" />
    </>
  ),
  physics: (
    <>
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-40 12 12)" />
      <path d="M7 4.4c2.5.4 5.8 2 8.6 4.4 4.2 3.6 6.2 7.8 4.6 9.7S13.8 19 9.6 15.4C5.4 11.8 3.4 7.6 5 5.7" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="5.4" cy="5.2" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  chemistry: (
    <>
      <path d="M9 3h6m-5 0v7l-5.5 8a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 10V3M7.2 14h9.6M10 17h.01m4 1h.01" />
    </>
  ),
  biology: (
    <>
      <path d="M12 21V11M12 15C6 15 3.5 12 4 6c6-.5 8 3 8 7m0-2c0-5 3-8 8-8 .5 5-2.5 8-8 8M7 10l5 5m0-4 4-4" />
    </>
  ),
  history: (
    <>
      <path d="m3 8 9-5 9 5H3Zm1 13h16M6 11v7m6-7v7m6-7v7M3 18h18" />
    </>
  ),
  geography: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <ellipse cx="12" cy="12" rx="4" ry="8.5" />
      <path d="M4 9h16M4 15h16" />
    </>
  ),
  philosophy: (
    <>
      <path d="M8.5 17c0-3-3-3.8-3-7a6.5 6.5 0 0 1 13 0c0 3.2-3 4-3 7h-7Zm.5 3h6M12 17v-5m-2-2 2 2 2-2" />
    </>
  ),
  sociology: (
    <>
      <circle cx="12" cy="7" r="3" />
      <path d="M6 21v-3a6 6 0 0 1 12 0v3M4 5a3 3 0 0 0 0 6M2 18v-2a4 4 0 0 1 3-4m15-7a3 3 0 0 1 0 6m2 7v-2a4 4 0 0 0-3-4" />
    </>
  ),
  portuguese: (
    <>
      <path d="M4 4h16v12H9l-5 4V4Zm4 4h8m-8 4h5" />
    </>
  ),
  tutor: (
    <>
      <path d="M5 4.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z" />
      <path d="m12 7 .8 2.2L15 10l-2.2.8L12 13l-.8-2.2L9 10l2.2-.8Z" />
    </>
  ),
}

/** Decorative by design: the surrounding link, button or heading owns its label. */
export default function StudyIcon({
  name = 'logo',
  size = 24,
  strokeWidth = 1.65,
  ...props
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      {drawings[name] || drawings.logo}
    </svg>
  )
}
