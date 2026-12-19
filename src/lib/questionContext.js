const IMAGE_MARKDOWN = /!\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\s*\)/g

export function markdownImages(text) {
  return [...String(text || '').matchAll(IMAGE_MARKDOWN)].map((match) => ({
    alt: match[1]?.trim(),
    src: match[2] || match[3]
  }))
}

export function questionHasImages(question) {
  return Boolean(question.files?.some(Boolean) || question.altFiles?.some(Boolean) ||
    [question.sharedContext, question.q, ...(question.opts || [])].some((text) => markdownImages(text).length))
}

export function questionSourceLabel(question) {
  const isExam = question.source === 'simulado' || question.source === 'enem' ||
    question.examSource || question.institution ||
    (Number.isInteger(question.year) && Number.isInteger(question.questionNumber))
  if (!isExam) return 'Questão gerada por IA'
  const year = question.year ? ` ${question.year}` : ''
  const number = question.questionNumber ? ` · questão ${question.questionNumber}` : ''
  const source = String(question.examSource || question.institution || 'enem').trim()
  const institutions = { enem: 'ENEM', fuvest: 'FUVEST', unicamp: 'Unicamp', fgv: 'FGV', ufrn: 'UFRN' }
  const institution = institutions[source.toLowerCase()] || question.institution || source
  return `${question.adapted ? 'Adaptada do ' : ''}${institution}${year}${number}`
}

export function buildQuestionContext(question, selected, { reveal = Number.isInteger(selected) } = {}) {
  const options = Array.isArray(question.opts) ? question.opts : []
  const correct = Number.isInteger(question.correctIndex) ? question.correctIndex : question.correct
  const stripImages = (value) => String(value || '').replace(IMAGE_MARKDOWN, (_image, alt) => alt ? `[Descrição da imagem: ${alt}]` : '[imagem]').trim()
  const formatOption = (index, limit = 230) => `${String.fromCharCode(65 + index)}) ${stripImages(options[index]).slice(0, limit)}`
  const details = [questionSourceLabel(question)]
  if (questionHasImages(question)) {
    details.push('A questão contém imagens que não foram enviadas à IA. Use apenas as descrições fornecidas. Se faltar informação visual essencial, peça ao aluno que descreva a figura.')
    const descriptions = [...(question.fileAlts || []), ...(question.altFileAlts || [])].filter((alt) => alt?.trim())
    if (descriptions.length) details.push(`Descrições disponíveis: ${[...new Set(descriptions)].join(' | ').slice(0, 280)}`)
  }
  if (reveal) {
    details.push(`Resposta do aluno: ${options[selected] !== undefined ? formatOption(selected, 100) : 'em branco'}`)
    if (options[correct] !== undefined) details.push(`Gabarito: ${formatOption(correct, 100)}`)
  } else {
    details.push('O aluno ainda não respondeu. Dê uma dica, sem revelar o gabarito.')
  }
  const explanation = reveal && question.explain ? `\nExplicação existente: ${stripImages(question.explain).slice(0, 300)}` : ''
  const alternatives = options.length ? `\nAlternativas:\n${options.map((_, index) => formatOption(index)).join('\n')}` : ''
  const leading = `${details.join('\n')}\nEnunciado: `
  const stem = [stripImages(question.sharedContext), stripImages(question.q)].filter(Boolean).join('\n\n') || 'Sem enunciado textual.'
  const budget = Math.max(0, 3350 - leading.length - alternatives.length - explanation.length)
  return `${leading}${stem.length > budget ? `${stem.slice(0, Math.max(0, budget - 26))} [enunciado abreviado]` : stem}${alternatives}${explanation}`
}
