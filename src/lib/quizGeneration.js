import { askAI } from './ai.js'
import {
  batchQuestionsForReview,
  distinctQuestions,
  questionForReview,
  validateQuestion,
} from './quizValidation.js'
import { normalizeStudySubject } from './subjectIdentity.js'

function readArray(text) {
  try {
    const value = JSON.parse(
      text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''),
    )
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function referencesOtherOptions(option) {
  const text = option
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  return (
    /\b(?:todas?|todos?|nenhum(?:a|as|s)?|ambas?|ambos?)\b.{0,48}\b(?:anteriores?|acima|abaixo|opcoes|alternativas)\b/.test(
      text,
    ) ||
    /\b(?:alternativas?|op(?:cao|coes)|letras?)\s+[a-e]\b(?:\s*[,;]\s*[a-e]\b|\s+(?:e|ou)\s+[a-e]\b)/.test(
      text,
    ) ||
    /^[*_\s]*\(?[a-e]\)?\s+(?:e|ou)\s+\(?[a-e]\)?(?:[.!)]|\s|$)/.test(text)
  )
}

function parseCandidates(text) {
  return readArray(text)
    .map((item) => {
      const q = item?.q ?? item?.question
      const opts = item?.opts ?? item?.options
      const correct = item?.correct ?? item?.answer
      return { q, opts, correct, subject: normalizeStudySubject(item?.subject) }
    })
    .filter(
      (item) =>
        validateQuestion(item) &&
        item.opts.length === 5 &&
        !item.opts.some(referencesOtherOptions),
    )
    .map(({ q, opts, correct, subject }) => ({
      q: q.trim(),
      opts: opts.map((option) => option.trim()),
      correct,
      subject,
    }))
}

function shuffleOptions(question, index) {
  const order = question.opts.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return {
    ...question,
    id: index + 1,
    opts: order.map((i) => question.opts[i]),
    correct: order.indexOf(question.correct),
  }
}

export async function generateVerifiedQuiz(
  topic,
  count,
  onStatus,
  { signal } = {},
) {
  const accepted = []
  let requestLimit = count
  // Duas rodadas no máximo para repor descartes sem gastar a cota indefinidamente.
  for (let attempt = 0; attempt < 2 && accepted.length < count; attempt++) {
    try {
      signal?.throwIfAborted()
      onStatus(
        attempt
          ? 'Gerando questões para completar o quiz...'
          : 'Gerando questões com IA...',
      )
      const text = await askAI(
        [
          {
            role: 'user',
            content: JSON.stringify({
              assunto: topic,
              quantidade: Math.min(requestLimit, count - accepted.length),
              enunciadosJaAceitos: accepted.map(({ q }) => q.slice(0, 120)),
            }),
          },
        ],
        {
          task: 'generate',
          temperature: 0.6,
          max_tokens: Math.min(3000, 1200 + (count - accepted.length) * 160),
          format: 'json',
          signal,
        },
      )
      const candidates = distinctQuestions([
        ...accepted,
        ...parseCandidates(text),
      ]).slice(accepted.length, count)
      if (!candidates.length) continue

      onStatus('Conferindo gabaritos e enunciados...')
      for (const batch of batchQuestionsForReview(candidates)) {
        const audit = await askAI(
          [
            {
              role: 'user',
              content: JSON.stringify(batch.map(questionForReview)),
            },
          ],
          {
            task: 'review',
            temperature: 0,
            max_tokens: 1600,
            format: 'json',
            signal,
          },
        )
        // Se a revisão der dois pareceres para a mesma questão, descarte-a.
        const reviews = readArray(audit)
        for (const [index, question] of batch.entries()) {
          const matches = reviews.filter((item) => item?.index === index)
          if (matches.length !== 1) continue
          const { correct, explain } = matches[0]
          if (
            correct !== question.correct ||
            typeof explain !== 'string' ||
            !explain.trim()
          )
            continue
          const verified = { ...question, explain: explain.trim() }
          if (validateQuestion(verified)) accepted.push(verified)
        }
      }
    } catch (error) {
      signal?.throwIfAborted()
      if (error.code === 'response_truncated' && attempt === 0) {
        requestLimit = Math.max(1, Math.floor((count - accepted.length) / 2))
        continue
      }
      if (!accepted.length) throw error
      break
    }
  }
  if (!accepted.length)
    throw new Error(
      'Não foi possível confirmar o gabarito de nenhuma questão. Tente gerar outro quiz.',
    )
  return accepted.map(shuffleOptions)
}
