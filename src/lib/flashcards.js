export const FLASHCARD_KEY = 'studyhub_flashcards'
export const MAX_FLASHCARDS = 200
export const MAX_CARD_TOPIC = 120
export const MAX_CARD_FRONT = 4000
export const MAX_CARD_BACK = 8000

export function readFlashcards() {
  try {
    const cards = JSON.parse(localStorage.getItem(FLASHCARD_KEY) || '[]')
    return Array.isArray(cards) ? cards.filter((card) => [card?.id, card?.topic, card?.front, card?.back]
      .every((value) => typeof value === 'string' && value.trim())).slice(0, MAX_FLASHCARDS) : []
  } catch { return [] }
}

export function writeFlashcards(cards) {
  localStorage.setItem(FLASHCARD_KEY, JSON.stringify(cards))
}

export function dueFlashcardIds(cards, schedule, now = Date.now()) {
  const scheduled = new Map(schedule.filter((item) => item?.source === 'flashcard').map((item) => [item.id, item]))
  return new Set(cards.filter((card) => {
    const review = scheduled.get(card.id)
    return !review || review.nextReview <= now
  }).map((card) => card.id))
}
