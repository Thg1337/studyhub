import React from 'react'
import { subjectGlyph } from './SubjectGlyph.jsx'

// The first closed contour carries the tint. Keep directional strokes open.
function glyph(name, d) {
  const contour = d.includes('Z') ? d.slice(0, d.indexOf('Z') + 1) : null
  return function Glyph({
    size = 24,
    illustrated = false,
    strokeWidth = 1.85,
    className = '',
    ...props
  }) {
    if (illustrated) return subjectGlyph(name, size, className)
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        stroke="currentColor"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        className={'hub-glyph ' + className}
        data-glyph={name}
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        {contour && (
          <path d={contour} stroke="none" fill="currentColor" opacity=".16" />
        )}
        <path d={d} />
      </svg>
    )
  }
}
export const LayoutDashboard = glyph(
  'LayoutDashboard',
  'M3 11 12 3l9 8v8q0 2-2 2h-4v-7H9v7H5q-2 0-2-2Z',
)
export const ListChecks = glyph(
  'ListChecks',
  'M8 4h11q2 0 2 2v13q0 2-2 2H6q-2 0-2-2v-5M2 8l2 2 4-5m3 4h6M8 14h9M8 17.5h5',
)
export const ClipboardCheck = glyph(
  'ClipboardCheck',
  'M8 5H5v16h14V5h-3M9 3h6v4H9ZM8 14l3 3 5-6',
)
export const Compass = glyph(
  'Compass',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
)
export const NotebookPen = glyph(
  'NotebookPen',
  'M6 3h12q2 0 2 2v14q0 2-2 2H6V3ZM3 7h5M3 12h5M3 17h5m4-9h5m-5 4h3',
)
export const Layers = glyph(
  'Layers',
  'M3 8h13v13H3ZM7 4l13-1 1 13M7 14l2 2 4-4',
)
export const Bookmark = glyph(
  'Bookmark',
  'M5 5q0-2 2-2h10q2 0 2 2v16l-7-4-7 4ZM9 7h6',
)
export const ChartNoAxesCombined = glyph(
  'ChartNoAxesCombined',
  'M3 20V13h3v7ZM11 20V10h3v10ZM19 20V5h2v15ZM3 9l5-5 4 1 4-3',
)
export const BookOpen = glyph(
  'BookOpen',
  'M2 5q6-1 10 2 4-3 10-2v14q-6-1-10 2-4-3-10-2ZM12 7v14',
)
export const MessageCircle = glyph(
  'MessageCircle',
  'M3 7q0-4 4-4h10q4 0 4 4v7q0 4-4 4h-6l-6 4v-4q-2 0-2-4ZM8 10h8m-8 4h4',
)
export const Sparkles = glyph(
  'Sparkles',
  'M10 4Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 2v6m-3-3h6',
)
export const Bot = glyph(
  'Bot',
  'M12 3v3M6 6h12q3 0 3 4v6q0 4-4 4H7q-4 0-4-4v-6q0-4 3-4ZM8 11v2m8-2v2m-6 3h4',
)
export const UserRound = glyph(
  'UserRound',
  'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21q0-6 8-6t8 6',
)
export const Pencil = glyph(
  'Pencil',
  'M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1ZM14 5l5 5M4 15l5 5',
)
export const PenLine = glyph(
  'PenLine',
  'M3 16 16 3l4 4L7 20H3Zm10 4h8M13 6l4 4',
)
export const ArrowRight = glyph('ArrowRight', 'M3 12h17m-7-7 7 7-7 7')
export const ArrowLeft = glyph('ArrowLeft', 'M21 12H4m7-7-7 7 7 7')
export const ArrowUp = glyph('ArrowUp', 'M12 21V4m-7 7 7-7 7 7')
export const ArrowUpRight = glyph('ArrowUpRight', 'M5 19 19 5M7 5h12v12')
export const Check = glyph('Check', 'M4 12l5 5L20 6')
export const CheckCheck = glyph('CheckCheck', 'M2 12l4 4L16 6m-6 9 3 3 9-10')
export const ChevronDown = glyph('ChevronDown', 'M5 9l7 6 7-6')
export const ChevronsUpDown = glyph(
  'ChevronsUpDown',
  'M7 9l5-5 5 5M7 15l5 5 5-5',
)
export const X = glyph('X', 'M5 5l14 14M5 19 19 5')
export const Plus = glyph('Plus', 'M12 4v16M4 12h16')
export const Trash2 = glyph(
  'Trash2',
  'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
)
export const Search = glyph(
  'Search',
  'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
)
export const SearchX = glyph(
  'SearchX',
  'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6M8 8l4 4m0-4-4 4',
)
export const Target = glyph(
  'Target',
  'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4m0 4 9-9m-4 0v4h4',
)
export const Flame = glyph(
  'Flame',
  'M12 2q1 7-5 10l-1-4C-2 21 15 26 19 17q3-7-7-15ZM9 20q-1-3 4-7 4 6 1 8',
)
export const Moon = glyph(
  'Moon',
  'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12ZM17 3v6m-3-3h6',
)
export const Sun = glyph(
  'Sun',
  'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
)
export const Star = glyph('Star', 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z')
export const Menu = glyph('Menu', 'M3 6h18M3 12h12M3 18h18')
export const Grid3X3 = glyph(
  'Grid3X3',
  'M3 3h18v18H3ZM9 3v18m6-18v18M3 9h18M3 15h18',
)
export const Undo2 = glyph('Undo2', 'M9 4 3 10l6 6M3 10h11q7 0 7 6v3')
export const Redo2 = glyph('Redo2', 'M15 4l6 6-6 6m6-6H10q-7 0-7 6v3')
export const Maximize2 = glyph(
  'Maximize2',
  'M4 10V4h6m4 16h6v-6M4 4l6 6m4 4 6 6',
)
export const Minimize2 = glyph(
  'Minimize2',
  'M4 10h6V4m4 16v-6h6M4 4l6 6m4 4 6 6',
)
export const Keyboard = glyph(
  'Keyboard',
  'M2 5h20v14H2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 16h8',
)
export const GripVertical = glyph(
  'GripVertical',
  'M9 6v.4M9 12v.4M9 18v.4M15 6v.4M15 12v.4M15 18v.4',
)
export const Download = glyph('Download', 'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5')
export const Upload = glyph('Upload', 'M4 16v4h16v-4M12 15V3m-5 5 5-5 5 5')
export const LogOut = glyph('LogOut', 'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5')
export const Mail = glyph('Mail', 'M3 5h18v14H3ZM3 6l9 7 9-7')
export const ShieldCheck = glyph(
  'ShieldCheck',
  'M12 2l9 4q0 12-9 16Q3 18 3 6ZM8 12l3 3 5-6',
)
export const TrendingUp = glyph('TrendingUp', 'M3 18l7-8 4 4 7-9m-6 0h6v6')
export const ChartColumn = glyph('ChartColumn', 'M3 20h18M6 16v-6m6 6V3m6 13V7')
export const Loader2 = glyph('Loader2', 'M21 12a9 9 0 1 1-9-9')
export const Percent = glyph(
  'Percent',
  'M4 20 20 4M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
)
export const AlertTriangle = glyph(
  'AlertTriangle',
  'M12 3 22 20H2ZM12 10v4m0 3v.1',
)
export const CheckCircle2 = glyph(
  'CheckCircle2',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6',
)
export const XCircle = glyph(
  'XCircle',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 9l6 6m0-6-6 6',
)
export const Info = glyph(
  'Info',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM11 11h1v5m-1 0h2m-1-9v.2',
)
export const Clock3 = glyph(
  'Clock3',
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v6h5',
)
export const Timer = glyph(
  'Timer',
  'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 2h4m-2 0v4m0 8 4-4m2-2 2-2',
)
export const RotateCcw = glyph('RotateCcw', 'M4 4v6h6M4 10a8 8 0 1 1 2 8')
export const RotateCw = glyph('RotateCw', 'M20 4v6h-6m6 0a8 8 0 1 0-2 8')
export const RefreshCw = glyph(
  'RefreshCw',
  'M20 4v5h-5m5 0A9 9 0 0 0 4 7m0 13v-5h5m-5 0a9 9 0 0 0 16 2',
)
export const History = glyph(
  'History',
  'M3 4v6h6M3 10a9 9 0 1 1 2 8m7-11v6l4 2',
)
export const Eye = glyph(
  'Eye',
  'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
)
export const EyeOff = glyph(
  'EyeOff',
  'M3 3l18 18M5 8l-3 4q6 9 14 6M9 5q7-2 13 7l-2 3',
)
export const CalendarDays = glyph(
  'CalendarDays',
  'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18M8 14h1m5 0h1m-7 3h1',
)
export const CalendarCheck = glyph(
  'CalendarCheck',
  'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18M8 15l3 3 5-5',
)
export const Lightbulb = glyph(
  'Lightbulb',
  'M9 17C9 14 5 14 5 9a7 7 0 1 1 14 0c0 5-4 5-4 8ZM10 21h4m-2-4v-5l-2-2m2 2 2-2',
)
export const KeyRound = glyph(
  'KeyRound',
  'M14 14a6 6 0 1 0-4-4l-7 7v4h5v-3h3v-2Z M16 8h.2',
)
export const Image = glyph(
  'Image',
  'M3 4h18v16H3ZM3 16l5-5 5 5 4-4 4 4M15 8h.4',
)
export const Play = glyph('Play', 'M6 3l15 9-15 9Z')
export const Youtube = glyph(
  'Youtube',
  'M6 5h12q4 0 4 4v6q0 4-4 4H6q-4 0-4-4V9q0-4 4-4ZM10 9l5 3-5 3Z',
)
export const HardDrive = glyph(
  'HardDrive',
  'M3 14l3-10h12l3 10v6H3Zm0 0h18M7 17h.1m4 0h.1',
)
export const Calculator = glyph(
  'Calculator',
  'M5 3h14v18H5ZM8 7h8M9 12h.2m5 0h.2M9 17h.2m5 0h.2',
)
export const ClipboardList = glyph(
  'ClipboardList',
  'M8 5H5v16h14V5h-3M9 3h6v4H9ZM9 12h6m-6 4h4',
)
export const FileText = glyph(
  'FileText',
  'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
)
export const FunctionSquare = glyph(
  'FunctionSquare',
  'M3 3h18v18H3ZM16 7q-4-2-4 4t-4 6m1-6h6',
)
export const Shapes = glyph(
  'Shapes',
  'M8 3l5 8H3ZM14 14h7v7h-7ZM10 18a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
)
export const SlidersHorizontal = glyph(
  'SlidersHorizontal',
  'M3 7h4m5 0h9M3 17h9m5 0h4M7 5h5v4H7Zm5 10h5v4h-5Z',
)
export const Shuffle = glyph(
  'Shuffle',
  'M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3q2 0 3-2m6-8q1-2 3-2h3m-3-3 3 3-3 3',
)
export const Brain = glyph(
  'Brain',
  'M12 5Q7 0 5 7q-5 5 0 10 1 7 7 3 6 4 7-3 5-5 0-10-2-7-7-2v15M5 7l3 3m11-3-3 3M5 17l3-3m11 3-3-3',
)
export const BrainCircuit = glyph(
  'BrainCircuit',
  'M12 5Q7 0 5 7q-5 5 0 10 1 7 7 3ZM5 7l3 3M5 17l3-3m4-6h5l3-4m-8 12h5l3 4m-8-8h9',
)
