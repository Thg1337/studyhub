import { loadVestibularEnemYear } from './vestibularBank.js'
import { recentQuestions } from './recentEnem.js'
import { validateQuestion } from './quizValidation.js'
export { DRAFT_KEY, readQuizDraft, reviewQuestions, missedQuestions } from './studyDraft.js'

const topicsBySubject = {
  Matemática: [
    { name: 'Porcentagem e proporcionalidade', offset: 135, indices: [147, 161, 164, 167, 173] },
    { name: 'Geometria', offset: 135, indices: [136, 145, 155, 165, 172] },
    { name: 'Probabilidade e estatística', offset: 135, indices: [137, 138, 140, 141, 157] },
    { name: 'Funções', offset: 135, indices: [151, 158, 159, 162, 170] }
  ],
  Geografia: [
    { name: 'Geopolítica e blocos econômicos', offset: 45, indices: [49, 51, 62, 85] },
    { name: 'Solos e uso da terra', offset: 45, indices: [48, 67, 71, 78, 83] },
    { name: 'Clima e impactos ambientais', offset: 45, indices: [64, 89] }
  ],
  História: [
    { name: 'História do Brasil', offset: 45, indices: [47, 50, 63, 77, 82, 84] },
    { name: 'Ditadura militar no Brasil', offset: 45, indices: [70, 80] },
    { name: 'História geral e formação dos Estados', offset: 45, indices: [59, 73, 74, 86] }
  ],
  Filosofia: [],
  Sociologia: [],
  Português: [
    { name: 'Interpretação de texto', offset: 0, indices: [9, 10, 11, 24, 45] },
    { name: 'Variação linguística e linguagem', offset: 0, indices: [8, 16, 20, 21, 22, 25] },
    { name: 'Literatura e recursos expressivos', offset: 0, indices: [7, 12, 13, 14, 18, 26] }
  ],
  Física: [
    { name: 'Mecânica: movimento e forças', offset: 95, indices: [100, 109, 124] },
    { name: 'Ondas e eletricidade', offset: 95, indices: [108, 111, 112, 113, 120, 128, 135] },
    { name: 'Termologia', sources: [
      { year: 2023, offset: 95, indices: [122] },
      { year: 2022, offset: 88, indices: [115] }
    ] }
  ],
  Química: [
    { name: 'Química orgânica', offset: 95, indices: [97, 102, 118, 123, 126] },
    { name: 'Soluções e cálculos químicos', offset: 90, indices: [94, 96, 110] },
    { name: 'Ligações e propriedades da matéria', offset: 95, indices: [121, 131] }
  ],
  Biologia: [
    { name: 'Ecologia', offset: 90, indices: [91, 115, 116, 119, 133] },
    { name: 'Genética e biotecnologia', offset: 90, indices: [106, 125, 134] },
    { name: 'Fisiologia e metabolismo', offset: 90, indices: [95, 98, 101, 105, 107, 127] }
  ]
}
export const studySubjects = Object.keys(topicsBySubject)
export const topicsForSubject = (subject) => {
  if (!studySubjects.includes(subject)) return []
  return topicsBySubject[subject].map((topic) => {
    const sources = topic.sources || [{ year: 2023, offset: topic.offset, indices: topic.indices }]
    const recent = Object.values(recentQuestions).flat().filter((item) => item.subject === subject && item.topic === topic.name)
    return { name: topic.name, subject, sources, recent, count: recent.length + sources.reduce((total, source) => total + source.indices.length, 0) }
  })
}

async function loadQuestionGroup(topic, { year, indices }, signal) {
  const questions = await loadVestibularEnemYear(year, 'ingles', signal)
  return indices.flatMap((index) => {
    // A curadoria usa o número original do caderno, nunca o ID do provedor.
    const item = questions.find((question) => question.questionNumber === index && (!question.language || question.language === 'ingles'))
    if (!validateQuestion(item)) return []
    return [{ ...item, topic: topic.name, subject: topic.subject, source: 'simulado' }]
  })
}

export async function loadTopicQuestions(topic, { signal } = {}) {
  const groups = await Promise.allSettled(topic.sources.map((source) => loadQuestionGroup(topic, source, signal)))
  signal?.throwIfAborted()
  const items = [...new Map(groups.flatMap((group) => group.status === 'fulfilled' ? group.value : [])
    .map((item) => [item.id, item])).values()]
  // Prefere a questão completa do provedor à adaptação local do mesmo caderno.
  const seen = new Set(items.map((item) => `${item.year}:${item.questionNumber}:${item.language || ''}`))
  const recent = (topic.recent || []).flatMap((item) => {
    const identity = `${item.year}:${item.questionNumber}:${item.language || ''}`
    if (seen.has(identity)) return []
    seen.add(identity)
    return [{ ...item, id: item.id.startsWith('sim-') ? item.id : `sim-${item.id}`, source: 'simulado' }]
  })
  if (!items.length && !recent.length) {
    const failed = groups.find((group) => group.status === 'rejected')
    throw failed?.reason || new Error('Nenhuma questão deste treino está disponível. Tente outro assunto.')
  }
  return [...items, ...recent]
}
