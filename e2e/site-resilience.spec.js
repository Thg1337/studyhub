import { expect, test } from '@playwright/test'

test('serves route-specific metadata before JavaScript and returns an actual 404', async ({ page, request }) => {
  const direct = await request.get('/explore')
  expect(direct.status()).toBe(200)
  expect(await direct.text()).toContain('<title>Explore um assunto | StudyHub</title>')
  expect(await direct.text()).toContain('property="og:title" content="Explore um assunto | StudyHub"')

  const practice = await request.get('/quiz/Matem%C3%A1tica')
  expect(practice.status()).toBe(200)
  expect(await practice.text()).toContain('<title>Prática de Matemática para o ENEM | StudyHub</title>')

  const missing = await page.goto('/endereco-que-nao-existe')
  expect(missing.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar ao início' }).click()
  await expect(page.getByRole('heading', { name: /^Estude uma matéria/ })).toBeVisible()
})

test('keeps navigation available after a route chunk fails and recovers on reload', async ({ page }) => {
  const progressChunk = /\/assets\/Progresso-[^/]+\.js$/
  await page.route(progressChunk, (route) => route.abort())
  await page.goto('/')
  const navigation = page.getByRole('navigation', { name: 'Navegação principal' })
  await navigation.getByText('Meu estudo', { exact: true }).click()
  await navigation.getByRole('link', { name: 'Meu progresso' }).click()
  await expect(page.getByRole('heading', { name: 'A página não carregou' })).toBeVisible()
  await expect(navigation).toBeVisible()
  await page.unroute(progressChunk)
  await page.getByRole('button', { name: 'Recarregar página' }).click()
  await expect(page.getByRole('heading', { name: 'Painel de estudos' })).toBeVisible()
})

test('study actions stay inside the subject card on desktop and mobile', async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Matemática' }) })
    const practice = card.getByRole('link', { name: 'Praticar Matemática' })
    const cardBox = await card.boundingBox()
    const practiceBox = await practice.boundingBox()
    expect(practiceBox.y + practiceBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height)
    await practice.click()
    await expect(page).toHaveURL(/\/quiz\/Matem.*estudo=treino/)
  }
})

test('mobile menu supports Escape, reduced motion and tutor focus restoration', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const menu = page.getByRole('button', { name: /menu$/ })
  await menu.click()
  const mobileNav = page.getByRole('navigation', { name: 'Navegação móvel' })
  await expect(mobileNav).toBeVisible()
  await mobileNav.getByRole('link', { name: 'Matérias' }).focus()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(menu).toBeFocused()
  const animationSeconds = await page.locator('h1 span.reveal').first().evaluate((title) => Number.parseFloat(getComputedStyle(title).animationDuration))
  expect(animationSeconds).toBeLessThan(0.001)

  await menu.click()
  await page.getByRole('button', { name: 'Tirar dúvida', exact: true }).click()
  const tutor = page.getByRole('dialog', { name: 'Tutor IA' })
  await expect(tutor.getByRole('button', { name: 'Fechar tutor IA' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(tutor).toBeHidden()
  await expect(menu).toBeFocused()
  await menu.click()
  await mobileNav.getByRole('link', { name: 'Meu progresso' }).click()
  await expect(page.getByRole('heading', { name: 'Painel de estudos' })).toBeFocused()
  await expect(page.locator('#conteudo-principal')).toHaveCSS('animation-name', 'none')
})

test('tutor can resend the same message after a timeout', async ({ page }) => {
  const received = []
  await page.route('**/api/chat', (route) => {
    received.push(route.request().postDataJSON().messages)
    if (received.length === 1) return route.fulfill({ status: 504, json: { error: 'Tempo esgotado' } })
    return route.fulfill({ json: { choices: [{ message: { content: 'A raiz de 9 é 3.' } }] } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Tirar dúvida', exact: true }).click()
  const tutor = page.getByRole('dialog', { name: 'Tutor IA' })
  await tutor.getByRole('textbox', { name: 'Mensagem para o Tutor' }).fill('Qual é a raiz de 9?')
  await tutor.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(tutor.getByRole('alert')).toBeVisible()
  await tutor.getByRole('button', { name: 'Reenviar mensagem' }).click()
  await expect(tutor.getByText('A raiz de 9 é 3.', { exact: true })).toBeVisible()
  await expect(tutor.getByRole('textbox', { name: 'Mensagem para o Tutor' })).toBeFocused()
  await expect(tutor.getByText('Qual é a raiz de 9?', { exact: true })).toHaveCount(1)
  expect(received).toHaveLength(2)
  expect(received[1]).toEqual(received[0])
})

test('going back from an open tutor restores focus on the destination page', async ({ page }) => {
  await page.goto('/')
  const navigation = page.getByRole('navigation', { name: 'Navegação principal' })
  await navigation.getByText('Meu estudo', { exact: true }).click()
  await navigation.getByRole('link', { name: 'Meu progresso' }).click()
  await expect(page.getByRole('heading', { name: 'Painel de estudos' })).toBeFocused()
  await page.getByRole('button', { name: 'Tirar dúvida', exact: true }).click()
  const tutor = page.getByRole('dialog', { name: 'Tutor IA' })
  await expect(tutor.getByRole('button', { name: 'Fechar tutor IA' })).toBeFocused()
  await page.goBack()
  await expect(tutor).toBeHidden()
  await expect(page.getByRole('heading', { name: /^Estude uma matéria/ })).toBeFocused()
})
