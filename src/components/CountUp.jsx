import React from 'react'
import { studyDuration, useStudyReducedMotion } from '../lib/motion.js'

export default function CountUp({ value }) {
  const reduced = useStudyReducedMotion()
  const [display, setDisplay] = React.useState(value)
  const previous = React.useRef(value)

  React.useEffect(() => {
    const from = previous.current
    previous.current = value
    if (reduced || from === value) {
      setDisplay(value)
      return undefined
    }
    let frame
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / (studyDuration.slow * 1000), 1)
      setDisplay(Math.round(from + (value - from) * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, reduced])

  return <span aria-label={`${value} acertos`}>{reduced ? value : display}</span>
}
