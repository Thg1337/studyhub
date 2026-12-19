import React, { useEffect, useRef, useState } from 'react'
import {
  Pencil,
  Grid3X3,
  Redo2,
  Check,
  GripVertical,
  Keyboard,
  Maximize2,
  Minimize2,
  Trash2,
  Undo2,
  X,
} from './Glyphs.jsx'

import DockGlass from './DockGlass.jsx'

const inks = [
  ['Padrão', 'var(--fg)'],
  ['Azul', 'var(--pad-blue)'],
  ['Verde', 'var(--pad-green)'],
  ['Coral', 'var(--pad-coral)'],
]

function keepOnScreen(x, y, { width, height }) {
  const margin = 12
  return {
    x: Math.max(
      margin,
      Math.min(x, document.documentElement.clientWidth - width - margin),
    ),
    y: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
  }
}

function point(event) {
  const { left, top, width, height } =
    event.currentTarget.getBoundingClientRect()
  const x = Math.max(0, Math.min(1000, ((event.clientX - left) * 1000) / width))
  const y = Math.max(0, Math.min(600, ((event.clientY - top) * 600) / height))
  return `${x.toFixed(1)} ${y.toFixed(1)}`
}

export default function Scratchpad({ open, onClose }) {
  const [history, setHistory] = useState([])
  const [cursor, setCursor] = useState(0)
  const [ink, setInk] = useState(inks[0][1])
  const [grid, setGrid] = useState(true)
  const strokes = React.useMemo(() => {
    const active = history.slice(0, cursor)
    return active.slice(active.lastIndexOf(null) + 1)
  }, [history, cursor])
  function commit(stroke) {
    setHistory(history.slice(0, cursor).concat(stroke))
    setCursor(cursor + 1)
  }
  const [preview, setPreview] = useState(null)
  const [notes, setNotes] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [position, setPosition] = useState(null)
  const drawing = useRef(null)
  const dragging = useRef(null)
  const panel = useRef(null)
  const closeButton = useRef(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    closeButton.current?.focus()
    return () => {
      drawing.current = null
      dragging.current = null
      setPreview(null)
      if (previous?.isConnected) previous.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const element = panel.current
    const fit = () => {
      const bounds = element.getBoundingClientRect()
      setPosition((previous) => {
        if (!previous) return previous
        const next = keepOnScreen(previous.x, previous.y, bounds)
        return next.x === previous.x && next.y === previous.y ? previous : next
      })
    }
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [open])

  function startDrag(event) {
    if (event.button !== 0 || dragging.current) return
    const bounds = panel.current.getBoundingClientRect()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragging.current = {
      id: event.pointerId,
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    }
  }

  function drag(event) {
    const handle = dragging.current
    if (handle?.id !== event.pointerId) return
    setPosition(
      keepOnScreen(
        event.clientX - handle.x,
        event.clientY - handle.y,
        panel.current.getBoundingClientRect(),
      ),
    )
  }

  function stopDrag(event) {
    if (dragging.current?.id === event.pointerId) dragging.current = null
  }

  function moveWithKeys(event) {
    const offsets = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const offset = offsets[event.key]
    if (!offset) return
    event.preventDefault()
    const bounds = panel.current.getBoundingClientRect()
    const step = event.shiftKey ? 60 : 16
    setPosition(
      keepOnScreen(
        bounds.left + offset[0] * step,
        bounds.top + offset[1] * step,
        bounds,
      ),
    )
  }

  function begin(event) {
    if (event.button !== 0 || drawing.current) return
    const start = point(event)
    const path = `M ${start} L ${start}`
    event.currentTarget.setPointerCapture(event.pointerId)
    drawing.current = { pointerId: event.pointerId, path, ink }
    setPreview({ path, ink })
  }

  function move(event) {
    if (drawing.current?.pointerId !== event.pointerId) return
    drawing.current.path += ` L ${point(event)}`
    setPreview({ ...drawing.current })
  }

  function end(event) {
    const stroke = drawing.current
    if (stroke?.pointerId !== event.pointerId) return
    drawing.current = null
    setPreview(null)
    commit({ path: stroke.path, ink: stroke.ink })
  }

  function close() {
    drawing.current = null
    setPreview(null)
    onClose()
  }

  if (!open) return null

  return (
    <section
      ref={panel}
      id="scratchpad"
      role="dialog"
      aria-labelledby="scratchpad-title"
      style={
        position
          ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' }
          : undefined
      }
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Escape') close()
        if (
          event.target.tagName !== 'TEXTAREA' &&
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === 'z'
        ) {
          event.preventDefault()
          setCursor(
            Math.max(
              0,
              Math.min(history.length, cursor + (event.shiftKey ? 1 : -1)),
            ),
          )
        }
      }}

      className="scratchpad-panel"
      data-expanded={expanded}
    >
      <DockGlass />
      <header>
        <h2 id="scratchpad-title" className="sr-only">
          Rascunho
        </h2>
        <button
          type="button"
          aria-label="Mover rascunho com as setas"
          aria-description="Arraste para mover"
          className="pad-handle"
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          onLostPointerCapture={stopDrag}
          onKeyDown={moveWithKeys}
        >
          <span className="practice-mark">
            <Pencil illustrated size={20} />
          </span>
          Rascunho
          <GripVertical size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-label={expanded ? 'Reduzir rascunho' : 'Ampliar rascunho'}
        >
          {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
        <button
          type="button"
          ref={closeButton}
          onClick={close}
          aria-label="Fechar rascunho"
        >
          <X size={20} />
        </button>
      </header>
      <div className="pad-tools">
        <div role="group" aria-label="Cor da caneta">
          {inks.map(([name, color]) => (
            <button
              type="button"
              key={name}
              aria-label={'Caneta ' + name.toLowerCase()}
              aria-pressed={ink === color}
              onClick={() => setInk(color)}
            >
              <span style={{ background: color }}>
                {ink === color && <Check size={14} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={grid}
          aria-label="Grade do quadro"
          onClick={() => setGrid((value) => !value)}
        >
          <Grid3X3 size={18} />
        </button>
        <button
          type="button"
          disabled={!cursor}
          aria-label={
            cursor && history[cursor - 1] === null
              ? 'Desfazer limpeza'
              : 'Desfazer traço'
          }
          onClick={() => setCursor(cursor - 1)}
        >
          <Undo2 size={19} />
        </button>
        <button
          type="button"
          disabled={cursor === history.length}
          aria-label="Refazer"
          onClick={() => setCursor(cursor + 1)}
        >
          <Redo2 size={19} />
        </button>
        <button
          type="button"
          disabled={!strokes.length}
          aria-label="Limpar quadro"
          onClick={() => commit(null)}
        >
          <Trash2 size={18} />
        </button>
      </div>
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        role="img"
        aria-label="Quadro para escrever com mouse, caneta ou toque"
        className="pad-board"
        data-grid={grid}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        <g
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {strokes.map(({ path, ink }, index) => (
            <path
              key={index}
              stroke={ink}
              vectorEffect="non-scaling-stroke"
              d={path}
            />
          ))}
          {preview && (
            <path
              stroke={preview.ink}
              vectorEffect="non-scaling-stroke"
              d={preview.path}
            />
          )}
        </g>
      </svg>
      <label className="pad-notes">
        <span>
          <Keyboard size={18} />
          Contas digitadas
        </span>
        <textarea
          rows={2}
          value={notes}
          placeholder="Ex. 12 × 5 = 60"
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
    </section>
  )
}
