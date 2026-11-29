const API_BASE = 'https://api.enem.dev/v1'
const INEP_BASE = 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos'
const PAGE_SIZE = 50
const MAX_PAGES = 6
const MAX_CACHED_EXAMS = 10
const MAX_CACHED_PAGES = 30
const PAGE_CACHE = 'studyhub-enem-pages-v2'
const examCache = new Map()

export const areaLabels = {
  linguagens: 'Linguagens',
  'ciencias-humanas': 'Ciências Humanas',
  'ciencias-natureza': 'Ciências da Natureza',
  matematica: 'Matemática'
}

export const examAreas = Object.keys(areaLabels)
export const examYears = Array.from({ length: 15 }, (_, index) => String(2023 - index))
export const recentExamYears = ['2026', '2025', '2024']
export const officialExamUrl = (year) => year ? `${INEP_BASE}/${year}` : INEP_BASE
export const officialExamSchedule = 'https://www.gov.br/inep/pt-br/acesso-a-informacao/perguntas-frequentes/exame-nacional-do-ensino-medio-enem/no-dia-do-exame-orientacoes/em-que-horario-serao-aplicadas'

export const examFormats = {
  custom: { label: 'Personalizado' },
  first: { label: '1º dia', seconds: 330 * 60, duration: '5h30', areas: examAreas.slice(0, 2) },
  second: { label: '2º dia', seconds: 300 * 60, duration: '5h', areas: examAreas.slice(2) },
  combined: { label: '180 questões', seconds: 630 * 60, duration: '10h30', areas: examAreas }
}

export function questionIdentity({ year, index, language }) {
  return `${year}-${index}${language ? `-${language}` : ''}`
}

const bookletAreas = {
  early: ['ciencias-natureza', 'ciencias-humanas', 'linguagens', 'matematica'],
  old: ['ciencias-humanas', 'ciencias-natureza', 'linguagens', 'matematica'],
  current: examAreas
}

export function normalizeEnemQuestion(item, year = item?.year) {
  if (!Number.isInteger(item?.index) || item.index < 1 || item.index > 180 ||
      !Array.isArray(item.alternatives) || item.alternatives.length !== 5 ||
      item.alternatives.filter((option) => option?.isCorrect === true).length !== 1) return null

  // Os cadernos do Inep agrupam 45 questões por área. As posições nas
  // edições 2009, 2010–2016 e desde 2017 diferem; a API tem rótulos divergentes.
  const edition = Number(year)
  const order = edition === 2009 ? bookletAreas.early : edition < 2017 ? bookletAreas.old : bookletAreas.current
  const discipline = order[Math.floor((item.index - 1) / 45)]
  const files = Array.isArray(item.files) ? item.files : []
  const prompt = [item.context, item.alternativesIntroduction].filter((part) => typeof part === 'string').join('\n\n').trim()
  const options = item.alternatives.map((option) => (typeof option?.text === 'string' && option.text.trim()) || (option?.file ? '(imagem)' : ''))
  if ((!prompt && !files.length) || options.some((option) => !option)) return null

  return {
    id: questionIdentity({ year, index: item.index, language: item.language }),
    source: 'simulado',
    year: Number(year),
    questionNumber: item.index,
    discipline,
    area: areaLabels[discipline],
    language: item.language || null,
    q: prompt,
    files,
    altFiles: item.alternatives.map((option) => option.file || null),
    opts: options,
    correct: item.alternatives.findIndex((option) => option.isCorrect === true),
    sourceUrl: officialExamUrl(year)
  }
}

const memoryPages = new Map()

async function openPageCache() {
  try { return await globalThis.caches?.open(PAGE_CACHE) } catch { return null }
}

async function storePage(cache, url, response) {
  if (!cache) return
  try {
    await cache.put(url, response)
    const keys = await cache.keys()
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_CACHED_PAGES)).map((key) => cache.delete(key)))
  } catch { /* o banco remoto segue disponível sem cache */ }
}

export async function fetchEnemPage(year, offset, { language = 'ingles', signal } = {}) {
  signal?.throwIfAborted()
  const key = `${year}-${language}-${offset}`
  if (memoryPages.has(key)) return memoryPages.get(key)
  const params = new URLSearchParams({ limit: PAGE_SIZE, offset })
  const defaultUrl = `${API_BASE}/exams/${year}/questions?${params}`
  const url = Number(year) === 2009 ? defaultUrl : defaultUrl + '&language=' + encodeURIComponent(language)
  const storage = await openPageCache()
  try {
    const cached = await storage?.match(url)
    const data = await cached?.json()
    signal?.throwIfAborted()
    if (Array.isArray(data?.questions)) return data
  } catch { /* tenta o banco remoto quando o cache estiver indisponível */ }

  let failure
  for (let attempt = 0; attempt < 2; attempt++) {
    signal?.throwIfAborted()
    const timeout = AbortSignal.timeout(7000)
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
    try {
      let response = await fetch(url, { signal: requestSignal })
      if (response.status === 400 && url !== defaultUrl) {
        const details = await response.clone().json().catch(() => null)
        if (/^Language .+ not found in exam$/i.test(details?.error?.message || '')) {
          response = await fetch(defaultUrl, { signal: requestSignal })
        }
      }
      if (response.ok) {
        const data = await response.clone().json()
        if (!Array.isArray(data.questions)) throw new Error('O banco do ENEM enviou uma resposta incompleta.')
        if (memoryPages.size >= MAX_CACHED_PAGES) memoryPages.delete(memoryPages.keys().next().value)
        memoryPages.set(key, data)
        void storePage(storage, url, response)
        return data
      }
      if (response.status === 429) {
        const error = new Error('O banco do ENEM atingiu o limite de consultas. Tente novamente em alguns minutos.')
        error.code = 'ENEM_RATE_LIMIT'
        throw error
      }
      failure = new Error(`Não foi possível buscar as questões de ${year} (HTTP ${response.status}).`)
      if (response.status < 500) break
    } catch (error) {
      signal?.throwIfAborted()
      if (error.message.startsWith('O banco do ENEM')) throw error
      failure = new Error(timeout.aborted ? 'A consulta às questões do ENEM demorou demais.' : 'Não foi possível conectar ao banco do ENEM.')
    }
  }
  throw failure
}

export async function loadExamYear(year, language, signal) {
  const key = `${year}-${language}`
  if (examCache.has(key)) return examCache.get(key)

  const questions = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await fetchEnemPage(year, page * PAGE_SIZE, { language, signal })
    for (const item of data.questions) {
      if (item?.language && item.language !== language) continue
      const normalized = normalizeEnemQuestion(item, year)
      if (normalized) questions.push(normalized)
    }
    if (!data.metadata?.hasMore) {
      const unique = [...new Map(questions.map((item) => [item.id, item])).values()]
      if (examCache.size >= MAX_CACHED_EXAMS) examCache.delete(examCache.keys().next().value)
      examCache.set(key, unique)
      return unique
    }
  }
  throw new Error(`O banco do ENEM enviou uma listagem incompleta para ${year}.`)
}
