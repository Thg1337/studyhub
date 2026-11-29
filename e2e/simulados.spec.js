import { expect, test } from '@playwright/test'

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

test('oferece os cadernos completos e a seleção recente sem depender da API', async ({ page }) => {
  await page.route('https://api.enem.dev/**', (route) => route.abort())
  await page.goto('/simulados')
  await expect(page.getByRole('link', { name: '1º dia, caderno do ENEM 2026' })).toHaveAttribute('href', /2026_PV_impresso_D1_CD1\.pdf$/)
  await expect(page.getByRole('link', { name: 'Gabarito do 2º dia do ENEM 2026' })).toHaveAttribute('href', /2026_GB_impresso_D2_CD7\.pdf$/)
  await page.getByRole('button', { name: /1º dia.*5h30/ }).click()
  await expect(page.getByRole('button', { name: '1º dia · 5h30', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()
  await page.getByRole('button', { name: /Personalizado.*Tempo flexível/ }).click()
  await page.getByRole('button', { name: 'Misturar anos', exact: true }).click()
  await page.getByRole('combobox', { name: 'Ano do ENEM' }).selectOption('2026')
  await page.getByRole('button', { name: 'Carregar prova' }).click()
  await expect(page.getByText('Questão 1 de 5 · Matemática · ENEM 2026 · Adaptada')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'inclui questões adaptadas' })).toBeVisible()
})
