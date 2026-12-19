export const VESTIBULAR_BASE = 'https://thg1337.github.io/API-VESTIBULAR/'
const CATALOG_TTL = 5 * 60 * 1000
const MAX_EXAMS = 12
let catalogCache = null
const examCache = new Map()
const labels = {
  linguagens: 'Linguagens', 'ciencias-humanas': 'Ciências Humanas',
  'ciencias-natureza': 'Ciências da Natureza', matematica: 'Matemática',
  indefinida: 'Não classificada'
}
const institutions = { inep: 'ENEM', 'enem.dev': 'ENEM', fuvest: 'FUVEST', unicamp: 'Unicamp', fgv: 'FGV', ufrn: 'UFRN' }
const entities = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', times: '×', divide: '÷', minus: '−',
  le: '≤', ge: '≥', ne: '≠', plusmn: '±', deg: '°', micro: 'µ',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', theta: 'θ',
  lambda: 'λ', pi: 'π', sigma: 'σ', Sigma: 'Σ', omega: 'ω', Omega: 'Ω',
  radic: '√', infin: '∞', middot: '·', copy: '©', reg: '®',
  aacute: 'á', agrave: 'à', acirc: 'â', atilde: 'ã', eacute: 'é', ecirc: 'ê',
  iacute: 'í', oacute: 'ó', ocirc: 'ô', otilde: 'õ', uacute: 'ú', ccedil: 'ç'
}
const decode = (text) => text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, entity) => {
  if (!entity.startsWith('#')) return entities[entity] ?? all
  const value = entity[1]?.toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1))
  return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : ''
})
const plain = (value) => typeof value === 'string' ? value.trim() : ''
const identifier = (value) => /^(?:[1-9]\d*)$/.test(String(value))

// Keep remote images inside the published collection or the original ENEM host.
function imageUrl(value) {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\\]/.test(value)) return null
  try {
    const url = new URL(decode(value.trim()), VESTIBULAR_BASE)
    if (url.protocol !== 'https:' || url.username || url.password) return null
    const collection = url.origin === 'https://thg1337.github.io' && url.pathname.startsWith('/API-VESTIBULAR/assets/')
    if (!collection && url.origin !== 'https://enem.dev') return null
    // These delimiters would break a Markdown image reference.
    return url.href.replace(/\(/g, '%28').replace(/\)/g, '%29')
  } catch { return null }
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return match ? decode(match[1] ?? match[2] ?? match[3]) : ''
}

function content(value) {
  const images = new Map()
  const addImage = (raw, alt = '') => {
    const url = imageUrl(raw)
    if (!url) return ''
    const label = decode(alt).replace(/[\[\]<>\r\n]/g, ' ').trim()
    if (!images.has(url)) images.set(url, label)
    return `![${label}](${url})`
  }
  function convert(input) {
    let text = typeof input === 'string' ? input : ''
    text = text.replace(/<!--[\s\S]*?(?:-->|$)/g, '')
      .replace(/<(script|style|iframe|object|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
      .replace(/<annotation\b[^>]*encoding=["']application\/x-tex["'][^>]*>([\s\S]*?)<\/annotation>/gi, (_, formula) => `$${decode(formula)}$`)
      .replace(/<img\b[^>]*>/gi, (tag) => addImage(attribute(tag, 'src'), attribute(tag, 'alt')))
      .replace(/!\[([^\]]*)\]\(\s*(<?[^\s)]+>?)(?:\s+["'][^"']*["'])?\s*\)/g, (_, alt, url) => addImage(url.replace(/^<|>$/g, ''), alt))
    text = text.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, table) => {
      const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
        [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((cell) => convert(cell[1]).replace(/\n+/g, ' ').replace(/\|/g, '\\|'))
      ).filter((row) => row.length)
      if (!rows.length) return convert(table)
      const width = Math.max(...rows.map((row) => row.length))
      const line = (row) => `| ${Array.from({ length: width }, (_, index) => row[index] || '').join(' | ')} |`
      return `\n\n${[line(rows[0]), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n')}\n\n`
    })
    const script = (inner, raised) => {
      const value = convert(inner)
      const original = raised ? '0123456789+-=()ni' : '0123456789+-=()aeioruvxjklmnpst'
      const mapped = raised ? '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ' : '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑᵢₒᵣᵤᵥₓⱼₖₗₘₙₚₛₜ'
      return [...value].every((char) => original.includes(char))
        ? [...value].map((char) => mapped[original.indexOf(char)]).join('')
        : `${raised ? '^' : '_'}(${value})`
    }
    text = text.replace(/<sup\b[^>]*>([\s\S]*?)<\/sup>/gi, (_, inner) => script(inner, true))
      .replace(/<sub\b[^>]*>([\s\S]*?)<\/sub>/gi, (_, inner) => script(inner, false))
      .replace(/<br\b[^>]*\/?\s*>/gi, '\n')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<\/?(?:p|div|section|article|h[1-6]|blockquote|ul|ol|pre)\b[^>]*>/gi, '\n\n')
      .replace(/<\/?(?:strong|b)\b[^>]*>/gi, '**')
      .replace(/<\/?(?:em|i)\b[^>]*>/gi, '*')
      // Match actual tags only; retain scientific comparisons such as x < 7.
      .replace(/<\/?[a-z][a-z0-9:-]*(?:\s[^<>]*?)?\s*\/?\s*>/gi, '')
    return decode(text).replace(/</g, '\\<').replace(/>/g, '\\>')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  }
  return { text: convert(value), images }
}

function contextValue(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  return value.statementHtml || value.statementText || value.text || ''
}

export function normalizeVestibularQuestion(item, exam) {
  if (!item || !exam || item.simulado !== true || item.answerVerified !== true || item.status !== 'ok' ||
      (item.questionType && item.questionType !== 'multipla_escolha') || !identifier(item.id) || !identifier(exam.id) ||
      (item.examId != null && String(item.examId) !== String(exam.id)) ||
      !/^[a-z\d.-]+$/i.test(exam.source || '') || !identifier(item.number) ||
      !Number.isInteger(Number(exam.year)) || Number(exam.year) < 1900 ||
      !Array.isArray(item.alternatives) || ![4, 5].includes(item.alternatives.length)) return null
  const alternatives = [...item.alternatives].sort((a, b) => String(a?.letter).localeCompare(String(b?.letter)))
  if (alternatives.some((option, index) => option?.letter !== 'ABCDE'[index])) return null
  const correct = alternatives.findIndex((option) => option.letter === item.answer)
  const flagged = alternatives.filter((option) => option.isCorrect === true)
  if (correct < 0 || flagged.length > 1 ||
      (alternatives.some((option) => typeof option.isCorrect === 'boolean') && (flagged.length !== 1 || !alternatives[correct].isCorrect))) return null

  const stem = content(item.statementHtml || item.statementText)
  const context = content(contextValue(item.sharedContext))
  const files = new Map([...context.images, ...stem.images])
  const optionContent = alternatives.map((option) => content(option.html || option.text))
  const optionImages = optionContent.map((option) => option.images)
  for (const [index, option] of alternatives.entries()) {
    const legacy = imageUrl(plain(option.text))
    if (legacy && /\.(?:png|jpe?g|webp|gif|svg)(?:[?#]|$)/i.test(legacy)) {
      optionImages[index].set(legacy, '')
      optionContent[index].text = ''
    }
  }
  for (const asset of Array.isArray(item.assets) ? item.assets : []) {
    const url = imageUrl(asset?.url)
    if (!url) continue
    const target = asset.alternativeLetter == null ? files : optionImages[alternatives.findIndex((option) => option.letter === asset.alternativeLetter)]
    if (target && !target.has(url)) target.set(url, plain(asset.altText))
  }
  const hasImages = files.size || optionImages.some((images) => images.size)
  if (item.hasImage === true && !hasImages) return null
  const opts = optionContent.map(({ text }, index) => {
    // The first image also goes in altFiles for old consumers; Markdown carries extras.
    for (const [url, alt] of optionImages[index]) {
      if (optionImages[index].size > 1 && !text.includes(`](${url})`)) text += `\n\n![${alt.replace(/[\[\]<>]/g, '')}](${url})`
    }
    return text.trim() || (optionImages[index].size ? '(imagem)' : '')
  })
  // Letter case carries scientific meaning (m/M, genes). Only quarantine exact
  // duplicates, including their attached figures, after Unicode/space cleanup.
  const optionKeys = opts.map((option, index) => JSON.stringify([
    option.normalize('NFC').replace(/\s+/g, ' ').trim(), [...optionImages[index].keys()].sort()
  ]))
  if (new Set(optionKeys).size !== opts.length) return null
  const q = stem.text
  if ((!q && !context.text && !files.size) || opts.some((option) => !option)) return null
  const area = plain(item.area).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const discipline = ({ humanas: 'ciencias-humanas', natureza: 'ciencias-natureza' })[area] || (labels[area] ? area : 'indefinida')
  const language = plain(item.language) || null
  const enem = ['inep', 'enem.dev'].includes(exam.source)
  let sourceUrl = `${VESTIBULAR_BASE}#exam-${exam.id}`
  try {
    const url = new URL(exam.sourceUrl)
    if (url.protocol === 'https:' && !url.username && !url.password) sourceUrl = url.href
  } catch { /* the published exam remains a source reference */ }
  return {
    id: `vb-${exam.source}-${exam.id}-${item.id}`, source: 'simulado',
    institution: institutions[exam.source] || exam.source.toUpperCase(), examSource: exam.source,
    examId: exam.id, sourceQuestionId: item.id, questionNumber: Number(item.number),
    year: Number(exam.year), day: exam.day ?? null, language,
    discipline, area: labels[discipline], subject: plain(item.subject) || null, topic: plain(item.topic) || null,
    q, sharedContext: context.text || null, files: [...files.keys()], fileAlts: [...files.values()],
    opts, altFiles: optionImages.map((images) => images.keys().next().value || null),
    altFileAlts: optionImages.map((images) => images.values().next().value || null), correct, sourceUrl,
    ...(enem ? { legacyEnemId: `${exam.year}-${item.number}${language ? `-${language}` : ''}` } : {})
  }
}

async function fetchJson(url, signal, refresh = false) {
  signal?.throwIfAborted()
  const timeout = AbortSignal.timeout(10000)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout
  try {
    const response = await fetch(url, { signal: combined, ...(refresh ? { cache: 'no-store' } : {}) })
    combined.throwIfAborted()
    if (!response.ok) {
      const error = new Error(`Não foi possível consultar o acervo de vestibulares (HTTP ${response.status}).`)
      error.status = response.status
      throw error
    }
    const data = await response.json()
    combined.throwIfAborted()
    return data
  } catch (error) {
    signal?.throwIfAborted()
    if (timeout.aborted) throw new Error('A consulta ao acervo de vestibulares demorou demais.')
    throw error
  }
}

function examUrl(exam) {
  if (typeof exam?.json !== 'string') return null
  try {
    const url = new URL(exam.json, VESTIBULAR_BASE)
    return url.origin === 'https://thg1337.github.io' && url.pathname.startsWith('/API-VESTIBULAR/') &&
      url.pathname.endsWith('.json') && !url.search && !url.hash && !url.username && !url.password ? url.href : null
  } catch { return null }
}

async function catalog({ signal, refresh = false } = {}) {
  signal?.throwIfAborted()
  if (!refresh && catalogCache && Date.now() - catalogCache.at < CATALOG_TTL) return structuredClone(catalogCache.data)
  const data = await fetchJson(`${VESTIBULAR_BASE}index.json`, signal, refresh)
  if (!Array.isArray(data?.exams) || !data.exams.length || data.exams.some((exam) =>
    !identifier(exam?.id) || !Number.isInteger(Number(exam.year)) || !/^[a-z\d.-]+$/i.test(exam.source || '') || !examUrl(exam)) ||
    new Set(data.exams.map((exam) => String(exam.id))).size !== data.exams.length) {
    throw new Error('O catálogo de vestibulares está incompleto ou inválido.')
  }
  signal?.throwIfAborted()
  catalogCache = { at: Date.now(), data }
  return structuredClone(data)
}

export const fetchVestibularCatalog = ({ signal } = {}) => catalog({ signal })
export async function listCatalogExams({ signal, source, year } = {}) {
  const { exams } = await catalog({ signal })
  return exams.filter((exam) => (!source || exam.source === source) && (!year || String(exam.year) === String(year)))
}

export async function loadVestibularExam(examId, { signal } = {}) {
  let index = await catalog({ signal })
  for (let attempt = 0; attempt < 2; attempt++) {
    signal?.throwIfAborted()
    const exam = index.exams.find((entry) => String(entry.id) === String(examId))
    if (!exam) throw new Error('Esta prova não está disponível no catálogo de vestibulares.')
    const url = examUrl(exam)
    if (examCache.has(url)) return structuredClone(examCache.get(url))
    try {
      const payload = await fetchJson(url, signal)
      if (!Array.isArray(payload?.data) || String(payload.exam?.id) !== String(exam.id) ||
          payload.exam?.source !== exam.source || Number(payload.exam?.year) !== Number(exam.year) ||
          (Number.isInteger(exam.questions) && payload.data.length !== exam.questions)) {
        throw new Error('A prova recebida do acervo está incompleta ou inválida.')
      }
      const normalized = payload.data.map((item) => normalizeVestibularQuestion(item, payload.exam)).filter(Boolean)
      signal?.throwIfAborted()
      if (examCache.size >= MAX_EXAMS) examCache.delete(examCache.keys().next().value)
      examCache.set(url, normalized)
      return structuredClone(normalized)
    } catch (error) {
      if (attempt !== 0 || error.status !== 404) throw error
      index = await catalog({ signal, refresh: true })
    }
  }
}
export const loadCatalogExam = loadVestibularExam

export async function loadVestibularEnemYear(year, language = 'ingles', signal) {
  signal?.throwIfAborted()
  const exams = (await listCatalogExams({ year, signal })).filter((exam) => ['inep', 'enem.dev'].includes(exam.source))
    .sort((a, b) => Number(b.source === 'inep') - Number(a.source === 'inep'))
  if (!exams.length) throw new Error(`Não há prova do ENEM de ${year} neste acervo.`)
  const batches = await Promise.all(exams.map((exam) => loadVestibularExam(exam.id, { signal })))
  signal?.throwIfAborted()
  const unique = new Map()
  for (const question of batches.flat()) {
    if (question.language && question.language !== language) continue
    if (!unique.has(question.legacyEnemId)) unique.set(question.legacyEnemId, question)
  }
  return [...unique.values()]
}
