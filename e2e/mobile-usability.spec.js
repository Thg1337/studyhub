import { expect, test } from '@playwright/test'

test('o menu cabe em uma tela baixa e libera o teclado ao fechar', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  await page.goto('/')
  const trigger = page.getByRole('button', { name: /menu$/ })
  await trigger.click()
  const sheet = page.getByRole('navigation', { name: 'Navegação móvel' })
  await sheet.getByRole('link', { name: 'Matérias' }).focus()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await expect(sheet).toBeHidden()
  expect(await page.evaluate(() => document.activeElement.closest('#menu-mobile'))).toBeNull()
  await trigger.click()
  await page.getByRole('button', { name: 'Tirar dúvida', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Tutor IA' })).toBeVisible()
})

test('o texto inteiro da alternativa favorita pode ser acionado', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    localStorage.setItem('studyhub_favorites', JSON.stringify([{
      id: 'favorita-linha', source: 'quiz', q: 'Quanto é dois mais dois?',
      opts: ['Três', 'Quatro'], correct: 1, subject: 'Matemática'
    }]))
  })
  await page.goto('/favoritas')
  const answer = page.getByRole('button', { name: /B\s+Quatro/ })
  await answer.getByText('Quatro', { exact: true }).click()
  await expect(answer).toHaveAttribute('aria-pressed', 'true')
})
