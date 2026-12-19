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

test('matérias abre tópicos localmente e volta à disciplina após a busca', async ({page})=>{
  let requests = 0
  await page.route('**/api/chat',route=>{
    requests++
    return route.fulfill({json:{choices:[{message:{content:'Explicação da geometria'}}]}})
  })
  await page.route('**/api/youtube',route=>route.fulfill({json:{items:[]}}))
  await page.goto('/explore')
  await expect(page.locator('.library-card')).toHaveCount(9)
  await page.getByRole('button',{name:'Matemática',exact:true}).click()
  await expect(page.getByRole('link',{name:'Praticar Matemática'})).toHaveAttribute('href',/estudo=treino/)
  expect(requests).toBe(0)
  await page.getByRole('button',{name:'Geometria',exact:true}).click()
  await expect(page.getByText('Explicação da geometria')).toBeVisible()
  await page.getByRole('button',{name:'Voltar às matérias'}).click()
  await expect(page.getByRole('heading',{name:'Matemática'})).toBeVisible()
  await page.getByRole('button',{name:'Todas as matérias'}).click()
  await page.getByRole('button',{name:'Filosofia',exact:true}).click()
  await expect(page.getByRole('button',{name:'O mito da caverna'})).toBeVisible()
  expect(requests).toBe(1)
})

test('o tutor permite editar a sugestão e quebrar linhas antes do envio', async ({ page }) => {
  const sent = []
  await page.route('**/api/chat', route => {
    sent.push(route.request().postDataJSON())
    return route.fulfill({ json: { choices: [{ message: { content: 'Exemplo recebido' } }] } })
  })
  const tutor = await openTutor(page)
  const input = tutor.getByRole('textbox', { name: 'Mensagem para o Tutor' })
  await tutor.getByRole('button', { name: 'Entender um conceito' }).click()
  await expect(input).toBeFocused()
  await input.press('End')
  await input.pressSequentially('a gravidade')
  await input.press('Shift+Enter')
  await input.pressSequentially('Use uma bola.')
  const draft = await input.inputValue()
  expect(draft).toContain('a gravidade\nUse uma bola.')
  expect(sent).toHaveLength(0)
  await input.press('Enter')
  await expect(tutor.getByText('Exemplo recebido')).toBeVisible()
  expect(sent).toHaveLength(1)
  expect(sent[0].messages).toEqual([{ role: 'user', content: draft }])
})
