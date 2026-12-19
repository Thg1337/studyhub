import { expect, test } from '@playwright/test'

const pages = [
  ['/', /Seu espaço de estudo/],
  ['/explore', 'Entenda um assunto'],
  ['/quiz/Matemática', 'Matemática'],
  ['/simulados', 'Simulados e vestibulares'],
  ['/flashcards', 'Flashcards'],
  ['/favoritas', 'Questões salvas'],
  ['/progresso', 'Painel de estudos'],
  ['/caderno', 'Caderno'],
  ['/conta', /Minha conta|Entrar no StudyHub/],
  ['/privacidade', 'Política de Privacidade'],
  ['/termos', 'Termos de Uso'],
]

test('a conta indisponível mantém o estudo gratuito acessível', async ({
  page,
}) => {
  await page.route('**/api/auth', (route) =>
    route.fulfill({ json: { available: false, user: null } }),
  )
  await page.goto('/conta')
  await expect(
    page.getByRole('heading', { name: 'Você pode estudar sem conta' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /assinar|comprar|premium/i }),
  ).toHaveCount(0)
  await page
    .getByRole('link', { name: 'Continuar estudando', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: /Seu espaço de estudo/ }),
  ).toBeVisible()
})

test('todas as páginas cabem no celular e no computador nos dois temas', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const theme of ['light', 'dark']) {
      await page.goto('/')
      await page.evaluate(
        (value) => localStorage.setItem('theme', value),
        theme,
      )
      for (const [route, title] of pages) {
        await page.goto(route)
        await expect(
          page.getByRole('heading', { level: 1, name: title }),
        ).toBeVisible()
        await expect(page.locator('html')).toHaveClass(
          theme === 'dark' ? /dark/ : /^$/,
        )
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${theme}: ${route} at ${width}px`,
        ).toBe(true)
      }
    }
  }
  expect(errors).toEqual([])
})

test('o caderno permite criar, editar, buscar e excluir na nova interface', async ({
  page,
}) => {
  await page.goto('/caderno')
  await page.getByLabel('Título', { exact: true }).fill('Fórmulas de revisão')
  await page
    .getByLabel('Anotação', { exact: true })
    .fill('Área do círculo = πr²')
  await page.getByRole('button', { name: 'Guardar anotação' }).click()
  await page.reload()
  await expect(
    page.getByRole('button', { name: /Fórmulas de revisão.*Área do círculo/ }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByLabel('Título', { exact: true }).fill('Geometria')
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await page
    .getByRole('textbox', { name: 'Buscar anotações' })
    .fill('não existe')
  await expect(
    page.getByText('Nenhum resultado.', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('textbox', { name: 'Buscar anotações' })
    .fill('geometria')
  await page.getByRole('button', { name: 'Excluir anotação Geometria' }).click()
  await expect(
    page.getByText('Nenhuma anotação ainda.', { exact: true }),
  ).toBeVisible()
})

test('o painel inicial mostra os dados reais e o tema escolhido persiste', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const now = new Date()
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    localStorage.setItem(
      'studyhub_daily_progress',
      JSON.stringify({ goal: 20, days: { [key]: 3 } }),
    )
    localStorage.setItem(
      'studyhub_study_events',
      JSON.stringify([
        {
          at: Date.now(),
          subject: 'Matemática',
          correct: true,
          durationMs: 1000,
        },
      ]),
    )
  })
  await page.goto('/')
  await expect(
    page.getByRole('link', {
      name: 'Meta do dia: 3 de 20 questões. Ver progresso',
    }),
  ).toBeVisible()
  await expect(
    page.locator('.dashboard-metric').filter({ hasText: 'Taxa de acertos' }),
  ).toContainText('100%')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Mudar para tema claro' }).click()
  await page.reload()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Mudar para tema escuro' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page
    .getByRole('link', { name: 'Meta do dia: 3 de 20 questões. Ver progresso' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Painel de estudos' }),
  ).toBeFocused()
})

test('a barra inferior permanece montada e o título visível durante a navegação', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Navegação principal' })
  await expect(nav).toBeVisible()
  await nav.evaluate((dock) => {
    window.navigationCheck = { frames: 0, gaps: 0 }
    const sample = () => {
      const check = window.navigationCheck
      if (!check) return
      check.frames++
      let node = document.querySelector('#conteudo-principal h1')
      if (!dock.isConnected || !node?.getClientRects().length) check.gaps++
      while (node) {
        if (Number(getComputedStyle(node).opacity) < 0.85) check.gaps++
        node = node.parentElement
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  for (const name of ['Matérias', 'Simulados', 'Início']) {
    const link = nav.getByRole('link', { name, exact: true })
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'page')
  }
  const result = await page.evaluate(() => {
    const check = window.navigationCheck
    delete window.navigationCheck
    return check
  })
  expect(result.frames).toBeGreaterThan(0)
  expect(result.gaps).toBe(0)
})

test('o seletor de matérias funciona pelo teclado sem abrir o menu do sistema', async ({
  page,
}) => {
  await page.goto('/quiz/Matemática')
  const field = page.getByRole('combobox', { name: 'Matéria da prática' })
  await expect(page.locator('select')).toHaveCount(0)
  await field.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(field).toBeFocused()
  await field.press('Enter')
  await expect(page.getByRole('option', { name: 'Matemática' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('option', { name: 'Biologia' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(field).toHaveText('Biologia')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Biologia')
})

test('a validação da meta usa o aviso do StudyHub e mantém o foco', async ({
  page,
}) => {
  await page.goto('/progresso')
  const goal = page.getByLabel('Meta diária de questões')
  await goal.fill('0')
  await page.getByRole('button', { name: 'Salvar meta' }).click()
  await expect(page.getByText('O valor mínimo é 1.')).toBeVisible()
  await expect(goal).toBeFocused()
})
