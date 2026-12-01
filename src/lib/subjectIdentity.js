export const subjectIdentity = {
  Matemática: { mark: '∑', tone: 'ochre' },
  Física: { mark: '↗', tone: 'blue' },
  Química: { mark: 'H₂O', tone: 'clay' },
  Biologia: { mark: '✳', tone: 'green' },
  História: { mark: '1850', tone: 'rose' },
  Geografia: { mark: '◒', tone: 'blue' },
  Filosofia: { mark: 'φ', tone: 'plum' },
  Sociologia: { mark: '◎', tone: 'teal' },
  Português: { mark: 'Aa', tone: 'ochre' }
}

export function normalizeStudySubject(value) {
  if (typeof value !== 'string') return null
  const normalized = value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase('pt-BR')
  return Object.keys(subjectIdentity).find((name) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR') === normalized) || null
}

export function dominantStudySubject(questions) {
  const counts = new Map()
  for (const question of questions) {
    const subject = normalizeStudySubject(question.subject)
    if (subject) counts.set(subject, (counts.get(subject) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || null
}
