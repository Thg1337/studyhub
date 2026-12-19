const base = 'https://thg1337.github.io/API-VESTIBULAR/'

export async function mockVestibular(page, exams) {
  await page.route(base + '**', (route) => {
    const url = new URL(route.request().url())
    const headers = { 'access-control-allow-origin': '*' }
    if (url.pathname.endsWith('/index.json'))
      return route.fulfill({
        headers,
        json: {
          formatVersion: 1,
          generatedAt: '2026-12-18T00:00:00Z',
          exams: exams.map(({ exam, data }) => ({
            ...exam,
            questions: data.length,
            json: `exam-${exam.id}.json`,
          })),
        },
      })
    const payload = exams.find(({ exam }) =>
      url.pathname.endsWith(`/exam-${exam.id}.json`),
    )
    if (payload) return route.fulfill({ headers, json: payload })
    if (url.pathname.includes('/assets/'))
      return route.fulfill({
        headers,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="teal"/></svg>',
      })
    return route.fulfill({ status: 404, headers, body: 'Not found' })
  })
}

export async function mockEnemQuestions(page, legacy, year = 2023) {
  const exam = { id: year, year, source: 'enem.dev', day: null }
  const data = legacy.map((question) => ({
    id: year * 1000 + question.index,
    examId: year,
    number: question.index,
    area: question.discipline,
    language: question.language || null,
    statementText: question.context,
    answer: 'ABCDE'[
      question.alternatives.findIndex((option) => option.isCorrect)
    ],
    answerVerified: true,
    status: 'ok',
    questionType: 'multipla_escolha',
    simulado: true,
    hasImage: Boolean(question.files?.length),
    alternatives: question.alternatives.map((option, index) => ({
      ...option,
      letter: 'ABCDE'[index],
    })),
    assets: (question.files || []).map((url) => ({
      url,
      alternativeLetter: null,
      altText: '',
    })),
  }))
  await mockVestibular(page, [{ exam, data }])
}
