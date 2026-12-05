import { expect, test } from '@playwright/test'

test('o ícone de perfil alterna entre Entrar e Minha conta', async ({ page }) => {
  const user = { email: 'aluno@example.test', plan: 'free' }
  let activeUser = null
  await page.route('**/api/auth', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: { available: true, user: activeUser } })
    const { action } = request.postDataJSON()
    if (action === 'send') return route.fulfill({ json: { sent: true } })
    if (action === 'verify') {
      activeUser = user
      return route.fulfill({ json: { user } })
    }
    if (action === 'logout') {
      activeUser = null
      return route.fulfill({ json: { signedOut: true } })
    }
    throw new Error(`Ação inesperada: ${action}`)
  })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const header = page.getByRole('banner')
  const enter = header.getByRole('link', { name: 'Entrar', exact: true })
  const profile = header.getByRole('link', { name: 'Minha conta', exact: true })
  await expect(enter).toHaveAttribute('href', '/login')
  await expect(enter).toHaveText('')
  await enter.click()
  await expect(page.getByRole('heading', { name: 'Entrar no StudyHub' })).toBeVisible()
  await page.getByLabel('E-mail', { exact: true }).fill(user.email)
  await page.getByRole('button', { name: 'Enviar código' }).click()
  await page.getByLabel('Código recebido por e-mail').fill('123456')
  await page.getByRole('button', { name: 'Confirmar código' }).click()

  await expect(page).toHaveURL(/\/conta$/)
  await expect(profile).toHaveAttribute('href', '/conta')
  await expect(page.getByText(user.email, { exact: true })).toBeVisible()
  await page.reload()
  await expect(profile).toBeVisible()
  await page.getByRole('button', { name: 'Sair', exact: true }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(enter).toHaveAttribute('href', '/login')
  await expect(page.getByText('Você saiu da sua conta.')).toBeVisible()
})
