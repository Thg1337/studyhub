import { expect, test } from '@playwright/test'
import { mockEnemQuestions } from './vestibular-fixtures.js'

test('preserva o tempo ao revisitar e recarregar e pede confirmação se houver questões em branco', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    if (sessionStorage.getItem('exam-timer-test')) return
    sessionStorage.setItem('exam-timer-test', '1')
    sessionStorage.setItem('studyhub_exam_draft', JSON.stringify({
      version: 1,
      questions: ['a', 'b'].map((id) => ({
        id, year: 2023, area: 'Matemática', q: 'Pergunta ' + id, opts: ['A', 'B', 'C', 'D', 'E'], correct: 0
      })),
      current: 0, answers: {}, yearsUsed: ['2023'], selectedDisciplines: ['matematica'], timerOn: true
    }))
    sessionStorage.setItem('studyhub_exam_timer', '41')
  })

  await page.goto('/simulados')
  await expect(page.getByRole('timer')).toContainText('00:41')
  await page.getByRole('button', { name: 'Ir para questão 2' }).click()
  await expect(page.getByRole('timer')).toContainText('03:00')
  await page.getByRole('button', { name: 'Ir para questão 1' }).click()
  await expect(page.getByRole('timer')).toContainText('00:41')
  await page.reload()
  await expect(page.getByRole('timer')).toContainText('00:41')

  const finish = page.getByRole('button', { name: 'Finalizar simulado', exact: true })
  await finish.click()
  const dialog = page.getByRole('dialog', { name: 'Finalizar simulado?' })
  await expect(dialog).toContainText('2 questões em branco')
  await expect(dialog.getByRole('button', { name: 'Continuar respondendo' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(finish).toBeFocused()
  await finish.click()
  await dialog.getByRole('button', { name: 'Finalizar mesmo assim' }).click()
  await expect(page.getByRole('heading', { name: 'Resultado do simulado' })).toBeVisible()
  await expect(page.getByText('Acertos · Em branco: 2')).toBeVisible()
})

test('oferece cadernos completos e carrega edição recente pelo acervo próprio', async ({ page }) => {
  await page.route('https://api.enem.dev/**', (route) => route.abort())
  await mockEnemQuestions(page, [136,137,138,139,140].map((index) => ({ index, discipline: 'matematica', context: `Questão completa do acervo ${index}`, files: [], alternatives: ['Correta','Segunda','Terceira','Quarta','Quinta'].map((text, i) => ({ text, isCorrect: i === 0 })) })), 2026)
  await page.goto('/simulados')
  await expect(page.getByRole('link', { name: '1º dia, caderno do ENEM 2026' })).toHaveAttribute('href', /2026_PV_impresso_D1_CD1\.pdf$/)
  await expect(page.getByRole('link', { name: 'Gabarito do 2º dia do ENEM 2026' })).toHaveAttribute('href', /2026_GB_impresso_D2_CD7\.pdf$/)
  await page.getByRole('button', { name: /1º dia.*5h30/ }).click()
  await expect(page.getByRole('button', { name: '1º dia · 5h30', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await page.getByRole('button', { name: /Personalizado.*Tempo flexível/ }).click()
  await page.getByRole('button', { name: 'Misturar anos', exact: true }).click()
  await page.getByRole('combobox', { name: 'Ano do ENEM' }).click()
  await page.getByRole('option', { name: '2026', exact: true }).click()
  await page.getByRole('button', { name: 'Carregar prova' }).click()
  await expect(page.getByText(/Questão 1 de 5 · Matemática · ENEM 2026/)).toBeVisible()
  await expect(page.getByText(/^Questão completa do acervo \d+$/)).toBeVisible()
})

test('retoma o simulado após fechar a aba e reabre o gabarito concluído sem contar respostas de novo', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 640 })
  await page.addInitScript(() => {
    sessionStorage.setItem('studyhub_exam_draft', JSON.stringify({
      version: 1,
      questions: ['a', 'b'].map((id) => ({
        id, year: 2023, area: 'Matemática', q: 'Pergunta ' + id,
        opts: ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta'], correct: 0
      })),
      current: 0, answers: {}, yearsUsed: ['2023'], selectedDisciplines: ['matematica'], timerOn: false
    }))
  })
  await page.goto('/simulados')
  await page.getByRole('button', { name: /A\s+Primeira/ }).click()
  await page.getByRole('button', { name: 'Próxima questão' }).click()
  await expect(page.getByText(/Questão 2 de 2/)).toBeVisible()
  await page.getByRole('button', { name: 'Sair e retomar depois' }).click()
  const pauseHeading = page.getByRole('heading', { name: 'Simulado em andamento' })
  await expect(pauseHeading).toBeFocused()
  await expect.poll(() => pauseHeading.evaluate((heading) => {
    const rect = heading.getBoundingClientRect()
    return rect.top >= document.querySelector('header').getBoundingClientRect().bottom && rect.bottom <= innerHeight
  })).toBe(true)
  await page.close()

  const resumed = await context.newPage()
  await resumed.goto('/simulados')
  await expect(resumed.getByRole('heading', { name: 'Simulado em andamento' })).toBeVisible()
  await expect(resumed.getByText(/1 de 2 respondidas/)).toBeVisible()
  await resumed.getByRole('button', { name: 'Retomar simulado' }).click()
  await expect(resumed.getByText(/Questão 2 de 2/)).toBeVisible()
  await resumed.getByRole('button', { name: /B\s+Segunda/ }).click()
  await resumed.getByRole('button', { name: 'Finalizar e corrigir' }).click()
  await expect(resumed.getByRole('heading', { name: 'Resultado do simulado' })).toBeVisible()

  await resumed.reload()
  await resumed.getByRole('button', { name: /Rever gabarito/ }).click()
  await resumed.getByText('Questão 2 · Matemática · Incorreta').click()
  await expect(resumed.getByText(/Sua resposta: B · Gabarito: A/)).toBeVisible()
  expect(await resumed.evaluate(() => JSON.parse(localStorage.getItem('studyhub_study_events')).length)).toBe(2)
})

test('o resumo acompanha o formato, a quantidade e o cronômetro', async ({page}) => {
  await page.goto('/simulados')
  await page.getByRole('button', {name:/180 questões.*10h30/}).click()
  const summary = page.locator('.exam-summary')
  await expect(summary.getByText('180', {exact:true})).toBeVisible()
  await expect(summary).toContainText('10h30')
  await page.getByRole('button', {name:'Personalizado', exact:true}).click()
  await page.getByRole('button', {name:'30', exact:true}).click()
  await expect(summary.getByText('30',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'3 min por questão'}).click()
  await expect(summary).toContainText('Livre')
})
