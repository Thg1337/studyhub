import { expect, test } from '@playwright/test'

async function openTutor(page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Tirar dúvida', exact: true }).click()
  return page.getByRole('dialog', { name: 'Tutor IA' })
}

test('aguarda Retry-After antes de permitir um novo envio no tutor', async ({ page }) => {
  let calls = 0
  await page.clock.install()
  await page.route('**/api/chat', (route) => {
    calls++
    if (calls === 1) return route.fulfill({
      status: 429,
      headers: { 'Retry-After': '30' },
      json: { code: 'chat_provider_rate_limit' }
    })
    return route.fulfill({ json: { choices: [{ message: { content: 'Resposta da segunda tentativa' } }] } })
  })
  const tutor = await openTutor(page)
  const input = tutor.getByRole('textbox', { name: 'Mensagem para o Tutor' })
  const retry = tutor.getByRole('button', { name: 'Reenviar mensagem' })
  const send = tutor.getByRole('button', { name: 'Enviar mensagem', exact: true })
  await input.fill('Questão original')
  await send.click()
  await expect(tutor.getByRole('alert')).toContainText('Aguarde 30 s')
  await expect(retry).toBeDisabled()
  await input.fill('Rascunho de outra dúvida')
  await expect(send).toBeDisabled()
  await input.press('Enter')
  expect(calls).toBe(1)
  await page.clock.fastForward(30_000)
  await expect(retry).toBeEnabled()
  await retry.click()
  await expect(tutor.getByText('Resposta da segunda tentativa')).toBeVisible()
  await expect(tutor.getByText('Questão original', { exact: true })).toHaveCount(1)
  await expect(input).toHaveValue('Rascunho de outra dúvida')
})

test('mantém a pergunta sem resposta no histórico ao enviar outra', async ({ page }) => {
  const delivered = []
  await page.route('**/api/chat', (route) => {
    delivered.push(route.request().postDataJSON().messages)
    if (delivered.length === 1) return route.fulfill({ status: 504, json: { error: 'Tempo esgotado' } })
    return route.fulfill({ json: { choices: [{ message: { content: 'Resposta à pergunta nova' } }] } })
  })
  const tutor = await openTutor(page)
  const input = tutor.getByRole('textbox', { name: 'Mensagem para o Tutor' })
  await input.fill('Primeira dúvida')
  await input.press('Enter')
  await expect(tutor.getByText('Sem resposta', { exact: true })).toBeVisible()
  await input.fill('Segunda dúvida')
  await input.press('Enter')
  await expect(tutor.getByText('Resposta à pergunta nova')).toBeVisible()
  await expect(tutor.getByText('Primeira dúvida', { exact: true })).toBeVisible()
  await expect(tutor.getByText('Sem resposta', { exact: true })).toHaveCount(1)
  expect(delivered[1]).toEqual([{ role: 'user', content: 'Segunda dúvida' }])
})

test('foca o assunto e anuncia os resultados de Explorar sem recriar a região', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  let finishExplanation
  const pendingExplanation = new Promise((resolve) => { finishExplanation = resolve })
  await page.route('**/api/chat', async (route) => {
    await pendingExplanation
    await route.fulfill({ json: { choices: [{ message: { content: 'Explicação reservada para o teste' } }] } })
  })
  await page.route('**/api/youtube', (route) => route.fulfill({ json: { items: [] } }))
  await page.goto('/explore')
  const announcement = page.getByRole('status', { name: 'Status da explicação' })
  const originalStatus = await announcement.elementHandle()
  await page.getByRole('button', { name: 'Fotossíntese' }).click()
  await expect(page.getByRole('heading', { name: 'Fotossíntese', exact: true })).toBeFocused()
  await expect(announcement).toHaveText('Buscando explicação sobre Fotossíntese.')
  const explanation = page.getByRole('heading', { name: 'Entenda o assunto' })
  await expect(explanation).toBeInViewport()
  const material = page.getByRole('heading', { name: 'Material de estudo' })
  expect((await explanation.boundingBox()).y).toBeLessThan((await material.boundingBox()).y)
  finishExplanation()
  await expect(announcement).toHaveText('Explicação sobre Fotossíntese disponível.')
  expect(await announcement.evaluate((el, original) => el === original, originalStatus)).toBe(true)
  await expect(page.getByRole('status', { name: 'Status das videoaulas' })).toHaveText('Nenhum vídeo encontrado.')
})
