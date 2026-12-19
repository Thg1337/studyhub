import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeVestibularQuestion, VESTIBULAR_BASE } from '../src/lib/vestibularBank.js'

const exam = { id: 196, year: 2027, source: 'unicamp', day: 1 }
const question = (extra = {}) => ({
  id: 10163, examId: 196, number: 17, simulado: true, answerVerified: true,
  status: 'ok', questionType: 'multipla_escolha', answer: 'C', area: 'indefinida',
  statementHtml: '<p>Leia os dados.</p><p>Qual é a resposta?</p>',
  alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, text: `Opção ${letter}`, isCorrect: letter === 'C' })),
  assets: [], ...extra
})
let instance = 0
const fresh = () => import(`../src/lib/vestibularBank.js?test=${++instance}`)
const entry = (extra = {}) => ({ ...exam, questions: 1, json: '2027-unicamp-dia-1-196.abc123.json', ...extra })
const index = (exams = [entry()]) => ({ generatedAt: '2026-12-10', exams })
const payload = (questions = [question()], metadata = exam) => ({ exam: metadata, data: questions })

test('normaliza quatro alternativas ordenadas, metadados estáveis e contexto sem inventar disciplina', () => {
  const item = question({
    alternatives: question().alternatives.reverse(),
    sharedContext: { id: 4, title: 'Texto comum', statementHtml: '<p>Primeiro parágrafo.</p><p>Segundo parágrafo.</p>' }
  })
  const normalized = normalizeVestibularQuestion(item, exam)
  assert.equal(normalized.id, 'vb-unicamp-196-10163')
  assert.equal(normalized.source, 'simulado')
  assert.equal(normalized.institution, 'Unicamp')
  assert.equal(normalized.examSource, 'unicamp')
  assert.equal(normalized.sourceQuestionId, 10163)
  assert.equal(normalized.questionNumber, 17)
  assert.equal(normalized.discipline, 'indefinida')
  assert.equal(normalized.area, 'Não classificada')
  assert.equal(normalized.subject, null)
  assert.equal(normalized.topic, null)
  assert.equal(normalized.sharedContext, 'Primeiro parágrafo.\n\nSegundo parágrafo.')
  assert.equal(normalized.q, 'Leia os dados.\n\nQual é a resposta?')
  assert.equal(normalized.correct, 2)
  assert.deepEqual(normalized.opts, ['Opção A', 'Opção B', 'Opção C', 'Opção D'])
})

test('converte HTML, entidades, fórmulas, tabelas e contexto string sem HTML executável', () => {
  const normalized = normalizeVestibularQuestion(question({
    sharedContext: '<p>Contexto &amp; referência</p>',
    statementHtml: '<script>alert(1)</script><p>Energia $E=mc^2$ e x &lt; 7. H<sub>2</sub>O.</p><table><tr><th>Valor</th><th>Unidade</th></tr><tr><td>2</td><td>m<sup>2</sup></td></tr></table><p>&#945; &times; &#x3B2; &lt;script&gt;</p>'
  }), exam)
  assert.match(normalized.q, /\$E=mc\^2\$/)
  assert.match(normalized.q, /H₂O/)
  assert.match(normalized.q, /\| Valor \| Unidade \|\n\| --- \| --- \|\n\| 2 \| m² \|/)
  assert.match(normalized.q, /α × β/)
  assert.ok(!normalized.q.includes('alert(1)'))
  assert.ok(!normalized.q.includes('<script>'))
  assert.equal(normalized.sharedContext, 'Contexto & referência')
})

test('mapeia imagens inline, assets por alternativa e URL legada, retendo todas as figuras', () => {
  const normalized = normalizeVestibularQuestion(question({
    hasImage: true,
    statementHtml: '<p>Compare <img src="./assets/enunciado.webp" alt="Diagrama" onerror="alert(1)"></p>',
    alternatives: question().alternatives.map((alt) => alt.letter === 'A' ? { ...alt, text: 'https://enem.dev/2023/image.png' } : alt),
    assets: [
      { url: './assets/enunciado.webp', alternativeLetter: null, altText: 'Diagrama' },
      { url: './assets/c1.webp', alternativeLetter: 'C', altText: 'C primeira' },
      { url: './assets/c2.webp', alternativeLetter: 'C', altText: 'C segunda' },
      { url: 'https://evil.test/image.png', alternativeLetter: null },
      { url: '../outside.webp', alternativeLetter: null },
      { url: 'https://thg1337.github.io/API-VESTIBULAR-other/a.webp', alternativeLetter: null }
    ]
  }), exam)
  assert.deepEqual(normalized.files, [VESTIBULAR_BASE + 'assets/enunciado.webp'])
  assert.equal(normalized.altFiles[0], 'https://enem.dev/2023/image.png')
  assert.equal(normalized.opts[0], '(imagem)')
  assert.equal(normalized.altFiles[2], VESTIBULAR_BASE + 'assets/c1.webp')
  assert.match(normalized.opts[2], /c1\.webp/)
  assert.match(normalized.opts[2], /c2\.webp/)
  assert.ok(!JSON.stringify(normalized).includes('evil.test'))
  assert.ok(!normalized.q.includes('onerror'))
})

test('resolve imagens Markdown do contexto e impede fontes externas, travessia e esquemas perigosos', () => {
  const normalized = normalizeVestibularQuestion(question({
    sharedContext: '![Contexto](./assets/contexto.webp)\n\nTexto comum.',
    statementHtml: '<p><img src="../fora.webp"><img src="https://thg1337.github.io/API-VESTIBULAR/index.json"><img src="https://thg1337.github.io/API-VESTIBULAR/assets/%2e%2e/fora.webp"><img src="data:image/png;base64,abc"><img src="https://evil.test/x.webp"></p><p>Texto válido.</p>'
  }), exam)
  assert.equal(normalized.sharedContext, `![Contexto](${VESTIBULAR_BASE}assets/contexto.webp)\n\nTexto comum.`)
  assert.deepEqual(normalized.files, [VESTIBULAR_BASE + 'assets/contexto.webp'])
  assert.equal(normalized.q, 'Texto válido.')
})

test('rejeita questões malformadas, anuladas, gabarito contraditório e imagem essencial ausente', () => {
  const malformed = [
    { simulado: false }, { answerVerified: false }, { status: 'anulada' },
    { questionType: 'discursiva' }, { answer: 'E' }, { id: null }, { examId: 10 },
    { alternatives: question().alternatives.slice(0, 3) },
    { alternatives: question().alternatives.map((alt) => ({ ...alt, letter: 'A' })) },
    { alternatives: question().alternatives.map((alt) => ({ ...alt, isCorrect: false })) },
    { statementHtml: '', statementText: '', assets: [] },
    { hasImage: true, assets: [{ url: 'javascript:alert(1)', alternativeLetter: null }] },
    { alternatives: question().alternatives.map((alt) => alt.letter === 'A' ? { ...alt, text: '' } : alt) }
  ]
  for (const changes of malformed) assert.equal(normalizeVestibularQuestion(question(changes), exam), null, JSON.stringify(changes))
})

test('mapeia áreas antigas sem inferir matéria e mantém identidade ENEM para migração', () => {
  for (const [area, expected] of [['humanas', 'ciencias-humanas'], ['natureza', 'ciencias-natureza'], ['matematica', 'matematica']]) {
    const normalized = normalizeVestibularQuestion(question({ area, language: 'ingles' }), { ...exam, source: 'inep' })
    assert.equal(normalized.discipline, expected)
    assert.equal(normalized.legacyEnemId, '2027-17-ingles')
    assert.equal(normalized.subject, null)
  }
})

test('quarentena somente duplicatas exatas, preservando diferenças de caixa científicas e de imagens', () => {
  const options = (texts) => question().alternatives.map((option, index) => ({ ...option, text: texts[index] }))
  assert.ok(normalizeVestibularQuestion(question({ alternatives: options(['70mΩ', '70MΩ', 'aa', 'Aa']) }), exam))
  assert.equal(normalizeVestibularQuestion(question({ alternatives: options(['CO2', 'CO2', 'Au3+', 'Au']) }), exam), null)
  assert.equal(normalizeVestibularQuestion(question({ alternatives: options(['Café', ' Cafe\u0301\n ', 'Terceira', 'Quarta']) }), exam), null)
  const imageOptions = question({
    alternatives: options(['', '', 'Terceira', 'Quarta']),
    assets: [
      { url: './assets/a.webp', alternativeLetter: 'A' },
      { url: './assets/b.webp', alternativeLetter: 'B' }
    ]
  })
  assert.ok(normalizeVestibularQuestion(imageOptions, exam))
  imageOptions.assets[1].url = imageOptions.assets[0].url
  assert.equal(normalizeVestibularQuestion(imageOptions, exam), null)
})

test('catálogo falho não envenena cache; cache é separado dos objetos retornados e respeita cancelamento', async (t) => {
  const client = await fresh()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return Response.json(calls === 1 ? { exams: [{ ...entry(), json: 'https://evil.test/exam.json' }] } : index())
  })
  await assert.rejects(client.fetchVestibularCatalog(), /inválido/)
  const catalog = await client.fetchVestibularCatalog()
  catalog.exams.length = 0
  assert.equal((await client.listCatalogExams()).length, 1)
  await assert.rejects(client.fetchVestibularCatalog({ signal: AbortSignal.abort() }), { name: 'AbortError' })
  assert.equal(calls, 2)
})

test('404 de caminho com hash atualiza catálogo e tenta o caminho novo uma única vez', async (t) => {
  const client = await fresh()
  const requested = []
  let catalogCalls = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requested.push([url, options.cache])
    if (url.endsWith('index.json')) return Response.json(index([entry({ json: ++catalogCalls === 1 ? 'old.hash.json' : 'new.hash.json' })]))
    return url.endsWith('old.hash.json') ? new Response(null, { status: 404 }) : Response.json(payload())
  })
  assert.equal((await client.loadCatalogExam(196))[0].id, 'vb-unicamp-196-10163')
  assert.deepEqual(requested.map(([url]) => url.split('/').at(-1)), ['index.json', 'old.hash.json', 'index.json', 'new.hash.json'])
  assert.equal(requested[2][1], 'no-store')
  await client.loadVestibularExam(196)
  assert.equal(requested.length, 4)
})

test('resposta de prova inválida e leitura cancelada não populam cache', async (t) => {
  const client = await fresh()
  const controller = new AbortController()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('index.json')) return Response.json(index())
    calls++
    if (calls === 1) return Response.json(payload([question()], { ...exam, id: 100 }))
    if (calls === 2) return { ok: true, json: async () => { controller.abort(); return payload() } }
    return Response.json(payload())
  })
  await assert.rejects(client.loadVestibularExam(196), /inválida/)
  await assert.rejects(client.loadVestibularExam(196, { signal: controller.signal }), { name: 'AbortError' })
  assert.equal((await client.loadVestibularExam(196)).length, 1)
  assert.equal(calls, 3)
})

test('timeout não fica em cache e permite nova tentativa', async (t) => {
  const client = await fresh()
  const nativeTimeout = AbortSignal.timeout.bind(AbortSignal)
  t.mock.method(AbortSignal, 'timeout', () => nativeTimeout(5))
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    if (++calls === 1) await new Promise((resolve) => setTimeout(resolve, 15))
    return Response.json(index())
  })
  await assert.rejects(client.fetchVestibularCatalog(), /demorou/)
  assert.equal((await client.fetchVestibularCatalog()).exams.length, 1)
  assert.equal(calls, 2)
})

test('limita cache de provas e agrega ENEM por ano/idioma com preferência Inep', async (t) => {
  const client = await fresh()
  const exams = Array.from({ length: 13 }, (_, i) => entry({ id: i + 1, json: `${i + 1}.hash.json`, source: i === 0 ? 'inep' : i === 1 ? 'enem.dev' : 'fuvest' }))
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url)
    if (url.endsWith('index.json')) return Response.json(index(exams))
    const descriptor = exams.find((entry) => url.split('/').at(-1) === entry.json)
    const questions = [question({ examId: descriptor.id, language: descriptor.id === 2 ? 'espanhol' : null })]
    return Response.json(payload(questions, descriptor))
  })
  const questions = await client.loadVestibularEnemYear(2027, 'ingles')
  assert.equal(questions.length, 1)
  assert.equal(questions[0].examSource, 'inep')
  for (const descriptor of exams) await client.loadVestibularExam(descriptor.id)
  const before = calls.length
  await client.loadVestibularExam(1)
  assert.equal(calls.length, before + 1)
})
