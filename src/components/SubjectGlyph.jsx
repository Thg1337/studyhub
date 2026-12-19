import React from 'react'

const paper = '#fff9e9'
const ink = '#222130'
const gold = '#ffcf55'
const coral = '#ff805a'
const mint = '#64d5ac'
const blue = '#76bdff'
const violet = '#ac92ff'

export const topicArt = {
  'Porcentagem e proporcionalidade': 'percent',
  Geometria: 'geometry',
  'Probabilidade e estatística': 'statistics',
  Funções: 'curve',
  'Geopolítica e blocos econômicos': 'geography',
  'Solos e uso da terra': 'biology',
  'Clima e impactos ambientais': 'climate',
  'História do Brasil': 'flag',
  'Ditadura militar no Brasil': 'document',
  'História geral e formação dos Estados': 'history',
  'Interpretação de texto': 'document',
  'Variação linguística e linguagem': 'speech',
  'Literatura e recursos expressivos': 'portuguese',
  'Mecânica: movimento e forças': 'physics',
  'Ondas e eletricidade': 'power',
  Termologia: 'heat',
  'Química orgânica': 'chemistry',
  'Soluções e cálculos químicos': 'math',
  'Ligações e propriedades da matéria': 'molecule',
  Ecologia: 'biology',
  'Genética e biotecnologia': 'dna',
  'Fisiologia e metabolismo': 'heart',
}

const subjects = {
  LayoutDashboard: (
    <g>
      <path fill={paper} d="M8 20h32v23H8Z" />
      <path d="M2 21 24 3l22 18-4 5-18-14L6 26Z" fill={coral} />
      <path fill={gold} d="M18 43V28h12v15Z" />
    </g>
  ),
  ClipboardList: (
    <g>
      <rect x="6" y="6" width="36" height="39" rx="5" fill={blue} />
      <path d="M11 11h26v29H11Z" fill={paper} />
      <rect x="16" y="3" width="16" height="11" rx="3" fill={gold} />
      <path d="m16 21 3 3 5-6m-8 13 3 3 5-6m4-6h5m-5 10h5" fill="none" />
    </g>
  ),
  Compass: (
    <g>
      <circle cx="24" cy="24" r="21" fill={gold} />
      <circle cx="24" cy="24" r="16" fill={paper} />
      <path d="m35 11-6 17-17 8 7-17Z" fill={blue} />
      <path d="m35 11-6 17-10-9Z" fill={coral} />
    </g>
  ),
  Bookmark: (
    <g transform="rotate(9 24 24)">
      <path d="M9 4h30v41L24 35 9 45Z" fill={coral} />
      <path fill={gold} d="m24 10 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z" />
    </g>
  ),
  Layers: (
    <g>
      <rect
        x="10"
        y="5"
        width="32"
        height="34"
        rx="5"
        transform="rotate(12 26 22)"
        fill={gold}
      />
      <g transform="rotate(-8 20 27)">
        <rect x="4" y="10" width="32" height="34" rx="5" fill={violet} />
        <path
          fill={paper}
          d="M20 16Q21 25 30 27Q21 28 20 38Q18 28 10 27Q18 25 20 16Z"
        />
      </g>
    </g>
  ),
  NotebookPen: (
    <g>
      <rect x="7" y="4" width="34" height="40" rx="5" fill={mint} />
      <path d="M14 5v38M4 12h6M4 24h6M4 36h6" />
      <path fill={paper} d="M19 12h17v12H19Z" />
      <path d="M23 18h9" />
      <path d="M28 44V31h7v13l-4-3Z" fill={coral} />
    </g>
  ),
  UserRound: (
    <g>
      <circle cx="24" cy="24" r="21" fill={blue} />
      <circle cx="24" cy="18" r="9" fill={paper} />
      <path d="M9 38q15-21 30 0-15 14-30 0Z" fill={violet} />
    </g>
  ),
  Pencil: (
    <g>
      <path d="m4 44 3-13L35 3q6-1 10 10L17 41Z" fill={gold} />
      <path d="m7 31 10 10-13 3Z" fill={paper} />
      <path d="m29 9 6-6q7 0 10 10l-6 6Z" fill={coral} />
      <path d="M12 36 34 14" />
    </g>
  ),
  Sparkles: (
    <g>
      <path
        fill={gold}
        d="M19 5Q22 23 37 25Q22 28 19 45Q16 28 1 25Q16 23 19 5Z"
      />
      <path d="m37 2 3 7 6 3-6 3-3 7-3-7-6-3 6-3Z" fill={violet} />
    </g>
  ),
  SlidersHorizontal: (
    <g>
      <rect x="3" y="5" width="42" height="38" rx="7" fill={violet} />
      <path d="M9 17h30M9 31h30" />
      <circle cx="17" cy="17" r="6" fill={paper} />
      <circle cx="31" cy="31" r="6" fill={gold} />
    </g>
  ),
  ShieldCheck: (
    <g>
      <path d="M24 3 43 10Q43 35 24 45Q5 35 5 10Z" fill={mint} />
      <path d="m14 23 7 7 13-14" fill="none" strokeWidth="4" />
    </g>
  ),
  percent: (
    <g transform="rotate(-9 24 24)">
      <path fill="#805bd2" d="M4 16 16 4h23q5 0 5 5v30q0 5-5 5H9q-5 0-5-5Z" />
      <path fill={violet} d="M4 15 16 3h23q4 0 4 5v27q0 5-5 5H9q-5 0-5-5Z" />
      <circle cx="12" cy="14" r="2" fill={paper} />
      <circle cx="22" cy="15" r="5" fill={gold} />
      <circle cx="33" cy="30" r="5" fill={paper} />
      <path d="m16 32 20-21" strokeWidth="3.5" />
    </g>
  ),
  geometry: (
    <g>
      <path d="M4 4v39h39Z" fill={blue} />
      <path d="M12 24v11h11Z" fill={paper} />
      <path d="M10 43v-4m7 4v-3m7 3v-4m7 4v-3" />
      <circle cx="34" cy="14" r="10" fill={gold} />
      <path d="m28 21 6-7h10" fill={coral} />
    </g>
  ),
  statistics: (
    <g>
      <rect x="4" y="23" width="11" height="20" rx="3" fill={violet} />
      <rect x="18" y="15" width="11" height="28" rx="3" fill={mint} />
      <rect x="32" y="5" width="11" height="38" rx="3" fill={coral} />
      <path d="M2 44h44" stroke={paper} />
      <circle cx="14" cy="13" r="10" fill={gold} />
      <path d="M14 3v10h10" fill={paper} />
    </g>
  ),
  curve: (
    <g transform="rotate(-5 24 24)">
      <rect x="4" y="4" width="40" height="40" rx="7" fill={mint} />
      <path d="M12 10v26h26" fill="none" />
      <path d="M9 15q17 43 29-5" strokeWidth="3.4" fill="none" />
      <circle cx="24" cy="30" r="4" fill={gold} />
      <circle cx="36" cy="16" r="4" fill={coral} />
    </g>
  ),
  climate: (
    <g>
      <circle cx="30" cy="17" r="13" fill={gold} />
      <path
        fill={paper}
        d="M9 34a7 7 0 0 1 0-14 10 10 0 0 1 20-1 8 8 0 1 1 4 15Z"
      />
      <path stroke={blue} strokeWidth="4" d="m13 39-2 4m12-4-2 4m12-4-2 4" />
    </g>
  ),
  flag: (
    <g>
      <path d="M6 4v40" stroke={gold} strokeWidth="4" />
      <path fill={mint} d="M7 6h37v27H7Z" />
      <path fill={gold} d="m10 19 15-10 16 10-16 11Z" />
      <circle cx="25" cy="19" r="6" fill={blue} />
    </g>
  ),
  document: (
    <g transform="rotate(6 24 24)">
      <path fill={paper} d="M6 3h26l10 10v31H6Z" />
      <path fill={coral} d="M31 3v11h11Z" />
      <path d="M13 13h11m-11 8h21m-21 7h21m-21 7h11" />
    </g>
  ),
  speech: (
    <g>
      <path fill={violet} d="M15 16h30v21h-5v8l-11-8H15Z" />
      <path fill={mint} d="M3 4h32v23H18L8 35v-8H3Z" />
      <path d="M10 13h18m-18 6h10" />
    </g>
  ),
  power: <path d="M27 2 6 27h14l-3 19 25-28H28l6-16Z" fill={gold} />,
  heat: (
    <g>
      <path d="M15 27V9a6 6 0 1 1 12 0v18a10 10 0 1 1-12 0Z" fill={paper} />
      <path d="M21 34V16" stroke={coral} strokeWidth="5" />
      <circle cx="21" cy="35" r="6" fill={coral} stroke="none" />
      <path d="M33 9h8m-8 7h5m-5 7h8" stroke={blue} />
    </g>
  ),
  molecule: (
    <g>
      <path
        d="m9 37 14-14 16 9M23 23V9"
        fill="none"
        stroke={paper}
        strokeWidth="5"
      />
      <circle cx="23" cy="9" r="6" fill={gold} />
      <circle cx="9" cy="37" r="7" fill={blue} />
      <circle cx="39" cy="32" r="6" fill={mint} />
      <circle cx="23" cy="23" r="9" fill={coral} />
    </g>
  ),
  dna: (
    <g transform="rotate(25 24 24)" fill="none">
      <path
        d="M14 8h20M17 15h14M17 33h14M14 40h20"
        stroke={gold}
        strokeWidth="3"
      />
      <path d="M13 4c0 22 22 18 22 40" stroke={mint} strokeWidth="6" />
      <path d="M35 4c0 22-22 18-22 40" stroke={violet} strokeWidth="6" />
    </g>
  ),
  heart: (
    <g>
      <path d="M24 43C-16 17 10-5 24 11 38-5 64 17 24 43Z" fill={coral} />
      <path
        d="M9 23h9l4-8 5 16 4-8h8"
        fill="none"
        stroke={paper}
        strokeWidth="3"
      />
    </g>
  ),
  math: (
    <g transform="rotate(-10 24 24)">
      <rect x="8" y="5" width="31" height="39" rx="6" fill="#7354c6" />
      <rect x="8" y="3" width="31" height="38" rx="6" fill={violet} />
      <rect x="13" y="8" width="21" height="9" rx="2" fill={paper} />
      <path d="M29 11v3m-4-3v3M14 24h6m-3-3v6m-3 5 5 5m0-5-5 5M27 24h6" />
      <rect x="24" y="29" width="12" height="9" rx="2.5" fill={gold} />
      <path d="M28 33.5h4" />
    </g>
  ),
  physics: (
    <g>
      <circle cx="24" cy="24" r="18" fill="#acdfff" stroke="none" />
      <g fill="none">
        <ellipse cx="24" cy="24" rx="22" ry="9" transform="rotate(-38 24 24)" />
        <ellipse cx="24" cy="24" rx="22" ry="9" transform="rotate(38 24 24)" />
      </g>
      <circle cx="24" cy="24" r="5" fill={gold} />
      <circle cx="9" cy="12" r="4" fill={blue} />
      <circle cx="39" cy="36" r="4" fill={coral} />
    </g>
  ),
  chemistry: (
    <g transform="rotate(9 24 24)">
      <path fill={paper} d="M17 7h14v11l12 18q3 7-5 7H10q-8 0-5-7l12-18Z" />
      <path fill={coral} d="M11 27q6-4 13 0t13 0l6 9q3 7-5 7H10q-8 0-5-7Z" />
      <rect x="14" y="3" width="20" height="6" rx="3" fill={blue} />
      <path d="M25 14h5m-3 5h4" />
      <circle cx="18" cy="33" r="2.6" fill={paper} />
      <circle cx="29" cy="37" r="1.8" fill={gold} />
    </g>
  ),
  biology: (
    <g>
      <path d="M22 32Q3 33 3 13q21 0 19 19" fill="#b3e571" />
      <path d="M23 26Q18 5 44 4q2 23-21 22" fill={mint} />
      <path d="M23 42V26l13-13M23 33 11 21" fill="none" />
      <path d="M23 37v-8" stroke="#47996d" />
      <path d="M8 44q14-14 32 0Z" fill={gold} />
    </g>
  ),
  history: (
    <g fill={paper}>
      <path d="M7 17h34v22H7Z" fill="#ee9061" />
      <path d="M7 17h6v21H7zm14 0h6v21h-6zm14 0h6v21h-6Z" />
      <path fill="#ffb17f" d="M3 14 24 3l21 11v4H3Z" />
      <circle cx="24" cy="12" r="2.5" fill={gold} />
      <path d="M6 37h36v4H6Z" />
      <path fill="#ffb17f" d="M3 41h42v4H3z" />
    </g>
  ),
  geography: (
    <g>
      <path
        d="M9 8a20 20 0 0 0 15 32v4m-10 0h20"
        stroke={gold}
        strokeWidth="3"
        fill="none"
      />
      <circle cx="25" cy="20" r="16" fill={blue} />
      <path
        fill={mint}
        d="M10 15q3-10 15-11l-2 6 4 4-5 5-2 6-6-4Zm30 1q4 14-12 20l1-7-3-4 6-6 5 1Z"
      />
      <path d="m6 6 5 5m26 21 4 4" fill="none" />
    </g>
  ),
  philosophy: (
    <g>
      <path
        fill={gold}
        d="M17 35c0-7-8-7-8-17a15 15 0 0 1 30 0c0 10-8 11-8 17Z"
      />
      <path d="M24 35V23l-5-5m5 5 5-5m-14-4 3-4" fill="none" />
      <path fill={violet} d="M17 34h14v6l-4 4h-6l-4-4Z" />
      <path d="M17 39h14M3 22l2-1m38 0 2 1" />
    </g>
  ),
  sociology: (
    <g>
      <path fill={blue} d="M2 36v-6a10 10 0 0 1 20 0v6Z" />
      <path fill={coral} d="M26 36v-6a10 10 0 0 1 20 0v6Z" />
      <circle cx="11" cy="15" r="6" fill={paper} />
      <circle cx="37" cy="15" r="6" fill={paper} />
      <path fill={violet} d="M11 43v-5a13 13 0 0 1 26 0v5Z" />
      <circle cx="24" cy="17" r="9" fill="#ffe2a9" />
    </g>
  ),
  portuguese: (
    <g>
      <path fill={mint} d="M3 12h42v30H28l-4 2-4-2H3Z" />
      <path fill={paper} d="M6 7q12-1 18 5 6-6 18-5v29q-11-1-18 4-7-5-18-4Z" />
      <path
        d="M24 12v28m-13-9 4-14 5 14m-7-5h5m11-2 8-2m-8 7 6-2"
        fill="none"
      />
      <path fill={coral} d="M30 8q4-2 8-2v12l-4-2-4 3Z" />
    </g>
  ),
}

export function subjectGlyph(name, size, className) {
  name =
    {
      BookOpen: 'portuguese',
      Calculator: 'math',
      ListChecks: 'ClipboardList',
      ClipboardCheck: 'ClipboardList',
      Lightbulb: 'philosophy',
      ChartNoAxesCombined: 'statistics',
    }[name] || name
  if (!Object.hasOwn(subjects, name)) return null
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={'subject-glyph ' + className}
      viewBox="0 0 48 48"
      width={size}
      height={size}
      stroke={ink}
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {subjects[name]}
    </svg>
  )
}
