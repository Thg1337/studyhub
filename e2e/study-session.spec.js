import { expect, test } from '@playwright/test'

test('abre treino pelo início e permite refazer um erro sem revelar o gabarito', async ({ page }) => {
  await page.route('https://api.enem.dev/v1/exams/2023/questions?*', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { questions: [136, 145, 155, 165, 172].map((index) => ({
      index, discipline: 'matematica', context: `Questão de geometria ${index}`, files: [],
      alternatives: ['Correta', 'Incorreta', 'Outra', 'Quarta', 'Quinta'].map((text, i) => ({ text, isCorrect: i === 0 }))
    })) }
  }))
  await page.goto('/')
  await page.getByRole('link', { name: 'Praticar Matemática', exact: true }).click()
  await page.getByRole('button', { name: /^Geometria/ }).click()
  await expect(page.getByText('Questão 1 de 8', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /B\s+Incorreta/ }).click()
  await expect(page.getByText('Resposta incorreta', { exact: true })).toBeVisible()
  const navigation = page.getByRole('navigation', { name: 'Navegação principal' })
  await navigation.getByText('Meu estudo', { exact: true }).click()
  await navigation.getByRole('link', { name: 'Meu progresso', exact: true }).click()
  await page.getByRole('link', { name: 'Abrir caderno de erros' }).click()
  await page.getByRole('combobox', { name: 'Matéria', exact: true }).selectOption('Matemática')
  await page.getByRole('button', { name: 'Refazer erros (1)' }).click()
  await expect(page.getByText('Questão 1 de 1')).toBeVisible()
  await expect(page.getByText('Resposta incorreta', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: /^A\s+Correta$/ }).click()
  await expect(page.getByText('Correto!', { exact: true })).toBeVisible()
})

test('a matéria escolhida no início define os treinos e o seletor atualiza a lista', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Praticar Geografia', exact: true }).click()
  const subject = page.getByLabel('Matéria da prática')
  await expect(subject).toHaveValue('Geografia')
  await expect(page.getByRole('button', { name: /^Solos e uso da terra/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Geopolítica/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Clima e impactos/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Geometria/ })).toHaveCount(0)
  await subject.selectOption('Matemática')
  await expect(page.getByRole('button', { name: /^Geometria/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Porcentagem/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Solos e uso da terra/ })).toHaveCount(0)
})

test('usa Enter nos controles sem avançar e renderiza fórmulas, figuras e impressão', async ({ page }) => {
  const formulaAssets = []
  page.on('request', (request) => {
    if (/\/assets\/katex\.min-[^/]+\.js$/.test(request.url())) formulaAssets.push(request.url())
  })
  await page.route('https://api.enem.dev/v1/exams/2023/questions?*', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { questions: [136, 145, 155, 165, 172].map((index) => ({
      index, discipline: 'matematica', context: '**Enunciado formatado**\n\nCalcule $x^2$.\n\n![Gráfico de teste](https://enem.dev/test-chart.svg)',
      files: ['https://enem.dev/test-chart.svg'],
      alternatives: ['Correta R$ 10,00', 'Incorreta R$ 20,00', 'Outra', 'Quarta', 'Quinta'].map((text, i) => ({ text, isCorrect: i === 0 }))
    })) }
  }))
  await page.route('https://enem.dev/test-chart.svg', (route) => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="blue"/></svg>'
  }))
  await page.goto('/quiz/Matem%C3%A1tica?estudo=treino')
  const geometry = page.getByRole('button', { name: /^Geometria/ })
  await expect(geometry).toBeVisible()
  expect(formulaAssets).toHaveLength(0)
  await geometry.click()
  const question = page.getByRole('article', { name: 'Questão atual' })
  await expect(question.getByText('Questão 1 de 8', { exact: true })).toBeVisible()
  await expect(question.locator('strong').getByText('Enunciado formatado', { exact: true })).toBeVisible()
  await expect(question.locator('math')).toHaveCount(1)
  expect(formulaAssets).toHaveLength(1)
  await expect(question.getByRole('img', { name: 'Gráfico de teste' })).toHaveCount(1)
  await question.getByRole('button', { name: 'Adicionar às favoritas' }).press('Enter')
  await expect(question.getByRole('button', { name: 'Remover das favoritas' })).toBeVisible()
  await expect(question.getByText('Questão 1 de 8', { exact: true })).toBeVisible()
  await question.getByRole('button', { name: 'Ampliar Gráfico de teste' }).click()
  const imageDialog = page.getByRole('dialog', { name: 'Gráfico de teste' })
  await expect(imageDialog).toBeVisible()
  await imageDialog.getByRole('button', { name: 'Fechar imagem' }).press('Enter')
  await expect(imageDialog).toHaveCount(0)
  await expect(question.getByText('Questão 1 de 8', { exact: true })).toBeVisible()
  await question.focus()
  await page.keyboard.press('1')
  await expect(question.getByText('Correto!', { exact: true })).toBeVisible()
  await question.focus()
  await page.keyboard.press('2')
  await expect(question.getByText('Correto!', { exact: true })).toBeVisible()
  const answers = await page.evaluate(() => JSON.parse(localStorage.getItem('studyhub_study_events') || '[]'))
  expect(answers).toHaveLength(1)
  await expect(question.getByRole('button', { name: 'Ver raciocínio com IA' })).toBeVisible()
  await question.getByRole('button', { name: 'Ir para questão 8', exact: true }).click()
  await question.getByRole('button', { name: 'Finalizar' }).click()
  await page.getByRole('alertdialog', { name: 'Finalizar o treino?' }).getByRole('button', { name: 'Finalizar mesmo assim' }).click()
  await expect(page.getByText('13% de aproveitamento')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { name: 'StudyHub · Questões e respostas' })).toBeVisible()
  await expect(page.locator('.print-only').getByRole('img', { name: 'Gráfico de teste' })).toHaveCount(5)
  await expect(page.locator('.print-only').getByText('Sua resposta: A · Gabarito: A')).toBeVisible()
})

test('Explorar inicia sugestões, espera o clique no vídeo e oculta respostas de revisão', async ({ page }) => {
  await page.route('**/api/chat', (route) => {
    const request = route.request().postDataJSON()
    const content = request.task === 'material' && request.kind === 'revisao'
      ? JSON.stringify([{ question: 'Pergunta de revisão de teste', answer: 'Resposta de revisão de teste' }])
      : 'Explicação de teste'
    return route.fulfill({ json: { choices: [{ finish_reason: 'stop', message: { content } }] } })
  })
  await page.route('**/api/youtube', (route) => route.fulfill({
    json: { items: [{ id: { videoId: 'abcdefghijk' }, snippet: { title: 'Aula de teste', channelTitle: 'Canal didático' } }] }
  }))
  await page.route('https://www.youtube.com/embed/**', (route) => route.fulfill({ body: '<main>Player de teste</main>' }))
  await page.goto('/explore')
  await expect(page.getByRole('group', { name: 'Tipo de material de estudo' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Sugestões para começar' })).toBeVisible()
  await page.getByRole('button', { name: 'Função quadrática' }).click()
  await expect(page.getByRole('group', { name: 'Tipo de material de estudo' })).toBeVisible()
  await expect(page.getByText('Explicação de teste')).toBeVisible()
  await expect(page.getByLabel('O que você quer estudar?')).toHaveValue('Função quadrática')
  const video = page.getByRole('button', { name: /Aula de teste/ })
  await expect(video).toBeVisible()
  await expect(page.locator('iframe')).toHaveCount(0)
  await video.click()
  await expect(page.locator('iframe[title="Aula de teste"]')).toBeVisible()
  await page.getByRole('button', { name: 'Revisão 5 min' }).click()
  await page.getByRole('button', { name: 'Gerar revisão', exact: true }).click()
  await expect(page.getByText('Pergunta de revisão de teste')).toBeVisible()
  await expect(page.getByText('Resposta de revisão de teste')).toBeHidden()
  await page.getByText('Mostrar resposta 1', { exact: true }).click()
  await expect(page.getByText('Resposta de revisão de teste')).toBeVisible()
})
