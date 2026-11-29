import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildQuestionContext } from '../src/lib/questionContext.js'
import { generateVerifiedQuiz } from '../src/lib/quizGeneration.js'

test('a dica omite o gabarito e conserva as descrições reais das figuras', () => {
  const question = {
    q: 'Observe ![Gráfico de vendas](https://enem.dev/grafico.png).',
    files: ['https://enem.dev/grafico.png'],
    altFiles: [null, 'https://enem.dev/alternativa.png'],
    altFileAlts: [null, 'Tabela anual'],
    opts: ['Trezentos', '(imagem)'],
    correct: 0,
    explain: 'Explicação que revela a resposta.',
    source: 'simulado', year: 2023, questionNumber: 20
  }
  const hint = buildQuestionContext(question)
  assert.match(hint, /imagens que não foram enviadas/)
  assert.match(hint, /Gráfico de vendas/)
  assert.match(hint, /Tabela anual/)
  assert.doesNotMatch(hint, /https?:|Gabarito:|Explicação que revela/)
  assert.match(buildQuestionContext({ ...question, correct: false, correctIndex: 0 }, 1), /Gabarito: A\) Trezentos/)
  assert.ok(buildQuestionContext({ ...question, q: 'Texto '.repeat(4000) }, 1).length <= 3350)
})

test('a geração descarta alternativas que perdem o sentido após embaralhamento', async (t) => {
  const good = { q: 'Qual é o resultado de 1 + 1?', opts: ['1', '2', '3', '4', '5'], correct: 1 }
  const bad = { q: 'Qual afirmação é verdadeira?', opts: ['Verdade A', 'Verdade B', 'C', 'D', 'Alternativas A e B'], correct: 4 }
  const requests = []
  const mock = t.mock.method(globalThis, 'fetch', async (_url, request) => {
    requests.push(JSON.parse(JSON.parse(request.body).messages[0].content))
    const result = requests.length === 1 ? [bad, good] : [{ index: 0, correct: 1, explain: 'A soma resulta em dois.' }]
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] }) }
  })
  const [question] = await generateVerifiedQuiz('soma', 1, () => {})
  assert.equal(mock.mock.callCount(), 2)
  assert.deepEqual(requests[1], [{ q: good.q, opts: good.opts }])
  assert.equal(question.opts[question.correct], '2')
})
