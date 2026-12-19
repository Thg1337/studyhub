import React from 'react'
import { subjectGlyph } from './SubjectGlyph.jsx'
import {
  BookOpen,
  LayoutDashboard,
  ListChecks,
  ClipboardCheck,
  Compass,
  NotebookPen,
  Layers,
  Bookmark,
  TrendingUp,
  Sparkles,
} from './Glyphs.jsx'
const drawings = {
  logo: BookOpen,
  dashboard: LayoutDashboard,
  questions: ListChecks,
  exam: ClipboardCheck,
  explore: Compass,
  notebook: NotebookPen,
  cards: Layers,
  saved: Bookmark,
  progress: TrendingUp,
  tutor: Sparkles,
}

export default function StudyIcon({
  name = 'logo',
  size = 24,
  className = '',
  ...props
}) {
  const Icon = drawings[name] || BookOpen
  return (
    subjectGlyph(name, size, className) || (
      <Icon size={size} className={className} {...props} />
    )
  )
}
