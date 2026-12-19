import React from 'react'
import { Image as ImageIcon, X } from 'lucide-react'
import LoadBoundary from './LoadBoundary.jsx'
import {
  markdownImages,
  questionHasImages,
  questionSourceLabel,
} from '../lib/questionContext.js'
import { safeImageUrl } from '../lib/safeUrl.js'
import useModalFocus from '../lib/useModalFocus.js'

const QuestionMarkdown = React.lazy(() => import('./QuestionMarkdown.jsx'))
const hasMarkdown = /[\\\x60$*_~|\[\]<>]|^(?: {0,3}[-+#]|\s*\d+[.)] )/m

function QuestionImage({ src, alt, onZoom, print }) {
  const [failed, setFailed] = React.useState(false)
  const url = safeImageUrl(src)
  if (!url) return alt ? <span>{alt}</span> : null
  if (failed)
    return onZoom && !print ? (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-accent underline"
      >
        Abrir imagem original
      </a>
    ) : (
      <span>{alt} · imagem indisponível</span>
    )
  const image = (
    <img
      src={url}
      alt={alt}
      loading={print ? 'eager' : 'lazy'}
      decoding={print ? 'auto' : 'async'}
      onError={() => setFailed(true)}
      className="my-2 max-h-[32rem] max-w-full rounded-xl bg-white object-contain"
    />
  )
  if (!onZoom || print) return image
  return (
    <button
      type="button"
      onClick={() => onZoom({ src: url, alt })}
      aria-label={`Ampliar ${alt}`}
      className="my-2 block max-w-full rounded-xl text-left"
    >
      {image}
      <span className="inline-flex items-center gap-1.5 text-xs text-muted">
        <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> Ampliar imagem
      </span>
    </button>
  )
}

function QuestionText({ text, alt, onZoom, print, inline = false }) {
  if (!text) return null
  const fallback = inline ? (
    <span className="whitespace-pre-line">{text}</span>
  ) : (
    <div className="mb-3 whitespace-pre-line last:mb-0">{text}</div>
  )
  if (!hasMarkdown.test(text)) return fallback
  const components = {
    p: ({ children }) =>
      inline ? (
        <span className="whitespace-pre-line">{children}</span>
      ) : (
        <div className="mb-3 whitespace-pre-line last:mb-0">{children}</div>
      ),
    img: ({ src, alt: description }) => (
      <QuestionImage
        key={src}
        src={src}
        alt={description || alt}
        onZoom={onZoom}
        print={print}
      />
    ),
    a: ({ children }) => <span>{children}</span>,
    table: ({ children }) => (
      <div className="overflow-x-auto">
        <table className="w-full text-left">{children}</table>
      </div>
    ),
    th: ({ children }) => (
      <th className="border border-line p-2 font-semibold">{children}</th>
    ),
    td: ({ children }) => (
      <td className="border border-line p-2">{children}</td>
    ),
    ol: ({ children }) => (
      <ol className="list-decimal space-y-1 ps-6">{children}</ol>
    ),
    ul: ({ children }) => (
      <ul className="list-disc space-y-1 ps-6">{children}</ul>
    ),
    pre: ({ children }) => <pre className="overflow-x-auto">{children}</pre>,
  }
  return (
    <LoadBoundary fallback={fallback}>
      <React.Suspense fallback={fallback}>
        <QuestionMarkdown text={text} components={components} />
      </React.Suspense>
    </LoadBoundary>
  )
}

export function QuestionStem({
  question,
  onZoom,
  print = false,
  className = '',
}) {
  const context =
    typeof question.sharedContext === 'string' &&
    question.sharedContext !== question.q
      ? question.sharedContext
      : ''
  const embedded = new Set(
    [context, question.q]
      .flatMap(markdownImages)
      .map(({ src }) => safeImageUrl(src))
      .filter(Boolean),
  )
  const images = (question.files || [])
    .map((src, index) => ({
      src,
      alt: question.fileAlts?.[index] || `Imagem do enunciado ${index + 1}`,
    }))
    .filter(({ src }) => !embedded.has(safeImageUrl(src)))
  return (
    <div className={`question-content min-w-0 break-words ${className}`}>
      {context && (
        <div className="mb-5 border-b border-line pb-4">
          <QuestionText
            text={context}
            alt="Imagem do contexto compartilhado"
            onZoom={onZoom}
            print={print}
          />
        </div>
      )}
      <QuestionText
        text={question.q}
        alt="Imagem do enunciado"
        onZoom={onZoom}
        print={print}
      />
      {images.map(({ src, alt }, index) => (
        <QuestionImage
          key={`${src}-${index}`}
          src={src}
          alt={alt}
          onZoom={onZoom}
          print={print}
        />
      ))}
    </div>
  )
}

export function QuestionOption({
  question,
  index,
  onZoom,
  print = false,
  className = '',
}) {
  const text = question.opts?.[index]
  const file = safeImageUrl(question.altFiles?.[index])
  const embedded = markdownImages(text).some(
    ({ src }) => file && safeImageUrl(src) === file,
  )
  const alt =
    question.altFileAlts?.[index] ||
    `Imagem da alternativa ${String.fromCharCode(65 + index)}`
  return (
    <span className={`question-content block min-w-0 break-words ${className}`}>
      {!(file && text === '(imagem)') && (
        <QuestionText
          text={text}
          alt={alt}
          onZoom={onZoom}
          print={print}
          inline
        />
      )}
      {file && !embedded && (
        <QuestionImage
          key={file}
          src={file}
          alt={alt}
          onZoom={onZoom}
          print={print}
        />
      )}
    </span>
  )
}

export function QuestionOptionZoom({ question, index, onZoom }) {
  const label = `Imagem da alternativa ${String.fromCharCode(65 + index)}`
  const embedded = markdownImages(question.opts?.[index])
  const attached = question.altFiles?.[index]
  const images = [
    ...embedded,
    ...(attached
      ? [{ src: attached, alt: question.altFileAlts?.[index] }]
      : []),
  ]
  const safeImages = new Map()
  for (const image of images) {
    const src = safeImageUrl(image.src)
    if (src && !safeImages.has(src)) safeImages.set(src, image.alt || label)
  }
  if (!safeImages.size) return null
  return (
    <div className="flex flex-wrap gap-2">
      {[...safeImages].map(([src, alt], index) => (
        <button
          key={src}
          type="button"
          onClick={() => onZoom({ src, alt })}
          className="inline-flex min-h-8 items-center gap-1.5 text-sm text-accent underline underline-offset-2"
        >
          <ImageIcon className="h-4 w-4" aria-hidden="true" /> Ampliar{' '}
          {label.toLocaleLowerCase('pt-BR')}
          {safeImages.size > 1 ? ` (${index + 1})` : ''}
        </button>
      ))}
    </div>
  )
}

export function QuestionImageNotice({ question, className = '' }) {
  if (!questionHasImages(question)) return null
  return (
    <p className={`text-xs text-muted ${className}`}>
      O tutor recebe o texto. Se a figura for necessária, descreva-a no chat.
    </p>
  )
}

export function QuestionSource({ question, className = '' }) {
  const label = questionSourceLabel(question)
  let url
  try {
    const candidate = new URL(question.sourceUrl)
    if (
      (candidate.origin === 'https://www.gov.br' &&
        candidate.pathname.startsWith('/inep/')) ||
      (candidate.origin === 'https://download.inep.gov.br' &&
        candidate.pathname.startsWith('/enem/')) ||
      (candidate.origin === 'https://thg1337.github.io' &&
        candidate.pathname.startsWith('/API-VESTIBULAR/'))
    )
      url = candidate.href
  } catch {
    /* questões antigas podem trazer apenas o ano */
  }
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-accent underline underline-offset-2 ${className}`}
    >
      {label}
    </a>
  ) : (
    <span className={className}>{label}</span>
  )
}

export function QuestionImageDialog({ image, onClose }) {
  const dialog = React.useRef(null)
  const close = React.useRef(null)
  useModalFocus(Boolean(image), dialog, close, onClose)
  if (!image) return null
  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={image.alt}
      onClick={onClose}
      className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(17,18,16,0.94)] p-4"
    >
      <button
        ref={close}
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onClose()
        }}
        aria-label="Fechar imagem"
        className="absolute right-5 top-5 inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/15 bg-white/10 text-white hover:bg-white/20"
      >
        <X className="h-6 w-6" />
      </button>
      <img
        src={image.src}
        alt={image.alt}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[85dvh] max-w-full rounded-xl bg-white object-contain"
      />
    </div>
  )
}
