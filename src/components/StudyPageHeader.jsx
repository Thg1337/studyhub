import React from 'react'

export default function StudyPageHeader({ children, description }) {
  return <header className="study-page-header no-print">
    <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">{children}</h1>
    {description && <p className="mt-3 max-w-2xl text-muted">{description}</p>}
  </header>
}
