import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { mockVestibular } from './vestibular-fixtures.js'

test('prova com quatro alternativas, contexto e imagens preserva a banca ao salvar e revisar', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const security = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
  ).routes[0].headers['Content-Security-Policy']
  await page.route('**/simulados', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': security },
    })
  })
  const asset = (name, alternativeLetter, altText) => ({
    url: `./assets/${name}.webp`,
    alternativeLetter,
    altText,
  })
  const exam = { id: 196, year: 2027, day: 1, source: 'unicamp' }
  const question = {
    id: 10163,
    examId: 196,
    number: 17,
    area: 'indefinida',
    subject: null,
    topic: null,
    sharedContext: '<p>Texto compartilhado da prova.</p>',
    statementHtml: '<p>Escolha o gráfico que representa a matriz.</p>',
    answer: 'B',
    status: 'ok',
    answerVerified: true,
    simulado: true,
    questionType: 'multipla_escolha',
    hasImage: true,
    alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({
      letter,
      text: `Gráfico ${letter}`,
      isCorrect: letter === 'B',
    })),
    assets: [
      asset('matriz', null, 'Matriz da questão'),
      ...['A', 'B', 'C', 'D'].map((letter) =>
        asset(letter, letter, `Gráfico ${letter}`),
      ),
    ],
  }
  await mockVestibular(page, [
    {
      exam,
      data: [
        question,
        {
          ...question,
          id: 10164,
          number: 18,
          status: 'anulada',
          simulado: false,
        },
      ],
    },
  ])
  await page.goto('/simulados')
  await page
    .getByRole('button', { name: /Personalizado.*Tempo flexível/ })
    .click()
  await page
    .getByRole('combobox', { name: 'Banca', exact: true })
    .click()
  await page.getByRole('option', { name: 'Unicamp', exact: true }).click()
  await expect(
    page.getByRole('combobox', { name: 'Prova do acervo' }),
  ).toContainText('2027')
  await page
    .getByRole('button', { name: 'Carregar prova', exact: true })
    .click()
  await expect(page.getByText(/Unicamp 2027 · questão 17/)).toBeVisible()
  await expect(page.getByText('Texto compartilhado da prova.')).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Matriz da questão', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('img', { name: 'Gráfico B', exact: true }),
  ).toBeVisible()
  expect(
    await page
      .getByRole('img', { name: 'Gráfico B', exact: true })
      .evaluate((el) => el.complete && el.naturalWidth > 0),
  ).toBe(true)
  await expect(page.getByRole('button', { name: /^E\s/ })).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Questão favorita', exact: true })
    .click()
  await page.getByRole('button', { name: /^B\s+Gráfico B/ }).click()
  await page.getByRole('button', { name: 'Finalizar e corrigir' }).click()
  await expect(
    page.getByRole('heading', { name: 'Resultado do simulado' }),
  ).toBeVisible()
  await expect(page.getByText('1 de 1', { exact: true })).toBeVisible()
  await page.goto('/favoritas')
  await expect(page.getByText(/Unicamp 2027 · questão 17/)).toBeVisible()
  await expect(page.getByText('Texto compartilhado da prova.')).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('img', { name: 'Gráfico B', exact: true }),
  ).toBeVisible()
  const stored = await page.evaluate(
    () => JSON.parse(localStorage.getItem('studyhub_favorites'))[0],
  )
  expect(stored.examSource).toBe('unicamp')
  expect(stored.opts).toHaveLength(4)
  expect(stored.correct).toBe(1)
})

test('falha do catálogo oferece recuperação sem apagar estudos', async ({
  page,
}) => {
  await page.route('https://thg1337.github.io/API-VESTIBULAR/**', (route) =>
    route.fulfill({
      status: 503,
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.goto('/simulados')
  await page
    .getByRole('button', { name: /Personalizado.*Tempo flexível/ })
    .click()
  await expect(
    page.getByRole('button', { name: 'Tentar consultar acervo novamente' }),
  ).toBeVisible()
  await page.unroute('https://thg1337.github.io/API-VESTIBULAR/**')
  await mockVestibular(page, [
    { exam: { id: 10, year: 2026, source: 'fuvest', day: 1 }, data: [] },
  ])
  await page
    .getByRole('button', { name: 'Tentar consultar acervo novamente' })
    .click()
  await page
    .getByRole('combobox', { name: 'Banca', exact: true })
    .click()
  await page.getByRole('option', { name: 'Fuvest', exact: true }).click()
  await expect(
    page.getByRole('combobox', { name: 'Prova do acervo' }),
  ).toContainText('2026')
})
