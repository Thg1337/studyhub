import { expect, test } from '@playwright/test'

const distinction = {
  q: 'Qual é a diferença entre “mal” e “mau”?',
  opts: ['Mal significa maldade em todos os casos.', 'Mau é o oposto de bom.', 'Mau é um verbo.', 'Mal é sempre adjetivo.', 'As duas palavras são sinônimas.'],
  correct: 1
}
const repeated = { ...distinction, q: 'Como distinguir “mau” de “mal”?' }
const practice = {
  q: 'Complete: depois de dormir ___, o aluno chegou cansado.',
  opts: ['más', 'maus', 'mau', 'mal', 'males'],
  correct: 3
}
const wrongKey = {
  q: 'Qual palavra é o oposto de “bem” na expressão “ele dormiu bem”?',
  opts: ['melhor', 'ótimo', 'mau', 'mal', 'bom'],
  correct: 2
}

test('deixa o assunto livre visível no celular e mantém os atalhos', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/quiz/Matem%C3%A1tica')
  const topic = page.getByLabel('Assunto', { exact: true })
  await expect(topic).toBeHidden()
  await page.getByText('Criar treino por assunto', { exact: true }).click()
  await expect(topic).toBeVisible()
  await expect(topic).toHaveValue('')
  await expect(page.locator('details[open]')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

  await page.goto('/quiz/Matem%C3%A1tica?estudo=gerar&topic=Fra%C3%A7%C3%B5es')
  await expect(page.getByText('Criar treino por assunto', { exact: true })).toBeFocused()
  await expect(topic).toBeVisible()
  await expect(topic).toHaveValue('Frações')

  await page.goto('/quiz/Matem%C3%A1tica?estudo=erros')
  await expect(page.getByText('As questões que você errar aparecerão aqui.')).toBeVisible()
})

test('gera a Prática com questões distintas e gabaritos confirmados', async ({ page }) => {
  const responses = [
    [distinction, repeated, wrongKey, { ...practice, opts: ['mau', ' MAL ', 'mal', 'má', 'maus'] }],
    [
      { index: 0, correct: 1, explain: 'Mau é adjetivo e seu antônimo é bom.' },
      { index: 1, correct: 3, explain: 'Mal é o oposto de bem nessa frase.' }
    ],
    [repeated, practice],
    [{ index: 0, correct: 3, explain: 'Mal modifica o verbo dormir e é o oposto de bem.' }]
  ]
  const topic = 'Diferença entre mal e mau'
  const classifications = []
  const requests = []
  await page.route('**/api/chat', async (route) => {
    const { task, messages } = route.request().postDataJSON()
    let reply
    if (task === 'classify') {
      classifications.push(messages[0].content)
      reply = { subject: 'Português' }
    } else {
      requests.push(JSON.parse(messages[0].content))
      reply = responses[requests.length - 1]
    }
    const content = JSON.stringify(reply)
    await route.fulfill({ json: { choices: [{ finish_reason: 'stop', message: { content } }] } })
  })
  await page.goto('/quiz/Matem%C3%A1tica')
  await page.getByText('Criar treino por assunto', { exact: true }).click()
  await page.getByRole('textbox', { name: 'Assunto', exact: true }).fill(topic)
  await page.getByLabel('Quantidade de questões').click()
  await page.getByRole('option', { name: '3', exact: true }).click()
  await page.getByRole('button', { name: 'Gerar questões' }).click()

  await expect(page.getByText('Questão 1 de 2')).toBeVisible()
  await expect(page.getByText(/Foi possível confirmar 2 de 3 questões/)).toBeVisible()
  expect(classifications).toEqual([topic])
  expect(requests).toHaveLength(4)
  expect(requests[1]).toEqual([distinction, wrongKey].map(({ q, opts }) => ({ q, opts })))
  expect(requests[2]).toMatchObject({ quantidade: 2, enunciadosJaAceitos: [distinction.q] })
  expect(requests[3]).toEqual([{ q: practice.q, opts: practice.opts }])
  await page.getByRole('button', { name: /Mau é o oposto de bom/ }).click()
  await expect(page.getByText('Correto!', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Ir para questão 2/ }).click()
  const question = page.getByRole('article', { name: 'Questão atual' })
  await expect(question.getByRole('heading', { name: 'Enunciado' })).toBeVisible()
  await expect(question.getByText(practice.q, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^[A-E]\s*mau$/ }).click()
  await expect(page.getByText('Resposta incorreta', { exact: true })).toBeVisible()
  await expect(page.getByText('Mal modifica o verbo dormir e é o oposto de bem.')).toBeVisible()
})

test('retoma um quiz antigo sem a repetição e conserva uma resposta válida', async ({ page }) => {
  await page.addInitScript(({ first, duplicate, next }) => {
    localStorage.setItem('studyhub_quiz_draft', JSON.stringify({
      questions: [{ ...first, id: 1 }, { ...duplicate, id: 2 }, { ...next, id: 3 }],
      answers: { 2: 1 },
      revealed: { 2: true },
      current: 0
    }))
  }, { first: distinction, duplicate: repeated, next: practice })
  await page.goto('/quiz/Matem%C3%A1tica')
  await expect(page.getByText('1 de 2 questões respondidas.')).toBeVisible()
  await page.getByRole('button', { name: 'Continuar quiz' }).click()
  await expect(page.getByText('Questão 2 de 2')).toBeVisible()
  const question = page.getByRole('article', { name: 'Questão atual' })
  await expect(question.getByText(practice.q, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Ir para questão 1, respondida' }).click()
  await expect(question.getByText(repeated.q, { exact: true })).toBeVisible()
  await expect(page.getByText('Correto!', { exact: true })).toBeVisible()
})
