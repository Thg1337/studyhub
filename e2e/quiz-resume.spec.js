import { expect, test } from '@playwright/test'

const questionSet = [1, 2, 3].map((id) => ({
  id, q: 'Enunciado de prática ' + id,
  opts: ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta'], correct: 0
}))
const practiceRoute = '/quiz/Matem%C3%A1tica'

async function installDraft(page, questions, review = false) {
  await page.addInitScript(({ questions, review }) => {
    if (sessionStorage.getItem('quiz-resume-fixture')) return
    sessionStorage.setItem('quiz-resume-fixture', '1')
    localStorage.setItem('studyhub_quiz_draft', JSON.stringify({
      questions, current: 0, answers: {}, revealed: {}, sessionId: 'treino-fixture', discipline: 'Matemática'
    }))
    if (review) {
      localStorage.setItem('studyhub_sr', JSON.stringify([{
        ...questions[0], id: 'outra-revisao', q: 'Enunciado de revisão independente', source: 'quiz',
        subject: 'Matemática', nextReview: Date.now() - 1000, lastResult: false, interval: 1
      }]))
    }
  }, { questions, review })
}

test('retoma treino e revisão separadamente e protege rascunho do mesmo tipo', async ({ page }) => {
  await installDraft(page, questionSet, true)
  await page.goto(practiceRoute + '?estudo=continuar-pratica')
  await expect(page.getByText('Enunciado de prática 1', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'A Primeira', exact: true }).click()
  await page.getByRole('button', { name: 'Sair e salvar para depois' }).click()
  await expect(page.getByRole('button', { name: 'Continuar quiz' })).toBeFocused()
  await page.getByRole('button', { name: /^Geometria/ }).click()
  const replacement = page.getByRole('alertdialog', { name: 'Substituir o treino salvo?' })
  await expect(replacement).toBeVisible()
  await replacement.getByRole('button', { name: 'Manter rascunho' }).click()
  await page.getByRole('button', { name: 'Revisar 1 questão pendente' }).click()
  await expect(page.getByText('Enunciado de revisão independente', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'A Primeira', exact: true }).click()
  await page.getByRole('button', { name: 'Sair e salvar para depois' }).click()
  await expect(page.getByRole('button', { name: 'Continuar revisão' })).toBeFocused()
  await page.goto(practiceRoute + '?estudo=continuar-revisao')
  await expect(page.getByText('Enunciado de revisão independente', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resultado da prática' })).toBeVisible()
  await page.goto(practiceRoute + '?estudo=continuar-pratica')
  await expect(page.getByText('Enunciado de prática 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Correto!', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sair e salvar para depois' }).click()
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Questões', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(practiceRoute + '$'))
  await page.goBack()
  await expect(page).toHaveURL(practiceRoute + '?estudo=continuar-pratica')
  const restored = page.getByRole('article', { name: 'Questão atual' })
  await expect(restored).toBeFocused()
  await expect(restored.getByText('Enunciado de prática 1', { exact: true })).toBeVisible()
  await expect(restored.getByText('Correto!', { exact: true })).toBeVisible()
})

test('avisa sobre questões em branco e permite voltar ou responder após a correção', async ({ page }) => {
  await installDraft(page, questionSet)
  await page.goto(practiceRoute + '?estudo=continuar')
  const question = page.getByRole('article', { name: 'Questão atual' })
  await question.getByRole('button', { name: 'Ir para questão 3', exact: true }).click()
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click()
  const prompt = page.getByRole('alertdialog', { name: 'Finalizar o treino?' })
  const back = prompt.getByRole('button', { name: 'Responder questões pendentes' })
  await expect(back).toBeFocused()
  await expect(prompt.getByText('Ainda há 3 questões em branco.')).toBeVisible()
  await back.click()
  await expect(question.getByText('Questão 1 de 3', { exact: true })).toBeVisible()
  await question.getByRole('button', { name: 'Ir para questão 3', exact: true }).click()
  await page.getByRole('button', { name: 'Finalizar', exact: true }).click()
  await prompt.getByRole('button', { name: 'Finalizar mesmo assim' }).click()
  await expect(page.getByText('0 respondidas · 3 em branco')).toBeVisible()
  await page.getByRole('button', { name: 'Responder questões em branco' }).click()
  await expect(question.getByText('Questão 1 de 3', { exact: true })).toBeVisible()
})

test('exibe a correção na tela e reaplica as avaliações sobre o intervalo anterior à tentativa', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await installDraft(page, questionSet.map((question) => ({
    ...question,
    opts: question.opts.map((option) => option + ' alternativa. ' +
      'Considere as informações do enunciado antes de avaliar todos os fatores apresentados. '.repeat(7))
  })))
  await page.goto(practiceRoute + '?estudo=continuar-pratica')
  const question = page.getByRole('article', { name: 'Questão atual' })
  await question.getByRole('button', { name: /^A Primeira alternativa/ }).click()
  const outcome = question.getByRole('status').filter({ hasText: 'Correto!' })
  await expect(outcome).toBeFocused()
  await expect(outcome).toBeInViewport()
  await page.reload()
  await expect(question.getByText('Correto!', { exact: true })).toBeVisible()
  await question.getByRole('button', { name: 'Ver explicação e revisão' }).click()
  await expect(question.getByRole('region', { name: 'Explicação e revisão' })).toBeFocused()
  const interval = () => page.evaluate(() => JSON.parse(localStorage.getItem('studyhub_sr'))[0].interval)
  expect(await interval()).toBe(5)
  await question.getByRole('button', { name: 'Difícil', exact: true }).click()
  expect(await interval()).toBe(2)
  await question.getByRole('button', { name: 'Fácil', exact: true }).click()
  expect(await interval()).toBe(10)
  await question.getByRole('button', { name: 'Difícil', exact: true }).click()
  expect(await interval()).toBe(2)
})
