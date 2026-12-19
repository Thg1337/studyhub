import { test, expect } from '@playwright/test'

const key = 'studyhub_notes_v1'

test('o caderno aceita atalhos, busca sem acentos e desfaz a exclusão', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/caderno')
  const body = page.getByLabel('Anotação', { exact: true })
  await body.fill('Fórmulas de física')
  await body.press('Control+s')
  await page.getByLabel('Buscar anotações').fill('formulas')
  await expect(page.getByText('Fórmulas de física')).toBeVisible()
  await page.getByRole('button', { name: /Excluir anotação/ }).click()
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
  await page.reload()
  await expect(page.getByText('Fórmulas de física')).toBeVisible()
})

test('ao atingir o limite, mantém a nota mais antiga e o texto em edição', async ({
  page,
}) => {
  await page.goto('/caderno')
  await page.evaluate(
    (name) =>
      localStorage.setItem(
        name,
        JSON.stringify(
          Array.from({ length: 200 }, (_, i) => ({
            id: String(i),
            title: 'Nota ' + i,
            body: '',
          })),
        ),
      ),
    key,
  )
  await page.reload()
  await page.getByLabel('Título', { exact: true }).fill('Rascunho')
  await page.getByRole('button', { name: 'Guardar anotação' }).click()
  await expect(page.getByRole('alert')).toContainText('200 notas')
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue(
    'Rascunho',
  )
  expect(
    await page.evaluate(
      (name) => JSON.parse(localStorage.getItem(name)).at(-1).title,
      key,
    ),
  ).toBe('Nota 199')
})

test('falha ao gravar mantém o rascunho sem anunciar sucesso', async ({
  page,
}) => {
  await page.goto('/caderno')
  await page.evaluate((name) => {
    const save = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === name) throw new DOMException('quota', 'QuotaExceededError')
      return save.call(this, k, v)
    }
  }, key)
  const body = page.getByLabel('Anotação', { exact: true })
  await body.fill('Meu rascunho')
  await page.getByRole('button', { name: 'Guardar anotação' }).click()
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar')
  await expect(body).toHaveValue('Meu rascunho')
  await expect(page.getByText('Nenhuma anotação ainda.')).toBeVisible()
})
