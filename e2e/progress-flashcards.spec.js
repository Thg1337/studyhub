import { expect, test } from '@playwright/test'

test('cria, edita e revisa um flashcard sem alterar a meta de questões', async ({ page }) => {
  await page.goto('/flashcards')
  await page.getByRole('button', { name: 'Criar cartão', exact: true }).click()
  await expect(page.getByLabel('Assunto', { exact: true })).toBeFocused()
  await page.getByLabel('Assunto', { exact: true }).fill('Matemática')
  await page.getByLabel('Pergunta', { exact: true }).fill('Qual é a metade de 20?')
  await page.getByLabel('Resposta', { exact: true }).fill('Dez')
  await page.getByRole('button', { name: 'Salvar cartão' }).click()
  await expect(page.getByRole('heading', { name: 'Qual é a metade de 20?' })).toBeVisible()

  await page.getByRole('button', { name: 'Editar cartão' }).click()
  await page.getByLabel('Resposta', { exact: true }).fill('20 ÷ 2 = 10')
  await page.getByRole('button', { name: 'Salvar cartão' }).click()
  await page.getByRole('button', { name: 'Mostrar resposta' }).click()
  await expect(page.getByText('20 ÷ 2 = 10', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Bom', exact: true }).click()
  await expect(page.getByText('1 flashcard revisado hoje')).toBeVisible()

  const navigation = page.getByRole('navigation', { name: 'Navegação principal' })
  await navigation.getByText('Meu estudo', { exact: true }).click()
  await navigation.getByRole('link', { name: 'Meu progresso' }).click()
  await expect(page.getByText('1 flashcard revisado hoje')).toBeVisible()
  await expect(page.getByText('0 de 10 questões hoje')).toBeVisible()
})

test('mostra os dados do backup e só substitui após confirmação', async ({ page }) => {
  await page.goto('/progresso')
  const goal = page.getByRole('spinbutton', { name: 'Meta diária de questões' })
  const input = page.getByLabel('Arquivo de backup')
  const file = {
    name: 'studyhub-dados.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      version: 1,
      exportedAt: '2026-11-24T18:23:00.000Z',
      progress: { goal: 25, days: {} },
      events: [],
      favorites: [],
      spaced: []
    }))
  }
  await input.setInputFiles(file)
  const preview = page.getByRole('alertdialog', { name: 'Revisar importação' })
  await expect(preview.getByRole('row', { name: /Meta diária de questões.*10.*25/ })).toBeVisible()
  await expect(preview.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await preview.getByRole('button', { name: 'Cancelar' }).click()
  await expect(goal).toHaveValue('10')

  await input.setInputFiles(file)
  await preview.getByRole('button', { name: 'Substituir dados' }).click()
  await expect(preview).toHaveCount(0)
  await expect(goal).toHaveValue('25')
})

test('recomenda um treino válido para uma área de baixo desempenho no simulado', async ({ page }) => {
  await page.addInitScript(() => {
    const events = Array.from({ length: 5 }, (_, index) => ({
      at: Date.now() - index * 1000,
      subject: 'Ciências da Natureza',
      correct: index < 2,
      source: 'simulado',
      durationMs: 10000
    }))
    localStorage.setItem('studyhub_study_events', JSON.stringify(events))
  })
  await page.goto('/progresso')
  await expect(page.getByRole('region', { name: 'Indicadores de desempenho' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Questões respondidas nos últimos sete dias' }).locator('.study-chart-bar')).toHaveText('5')
  await page.getByRole('link', { name: 'Praticar Biologia' }).click()
  await expect(page).toHaveURL(/\/quiz\/Biologia\?estudo=treino$/)
})
