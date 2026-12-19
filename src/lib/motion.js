import { useSyncExternalStore } from 'react'

export const studyEase = [0.2, 0, 0, 1]
export const studyDuration = { quick: 0.12, standard: 0.22, slow: 0.32 }

const motionQuery = typeof window !== 'undefined'
  ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
  : null
const subscribe = (notify) => {
  motionQuery?.addEventListener('change', notify)
  return () => motionQuery?.removeEventListener('change', notify)
}
const getSnapshot = () => motionQuery?.matches ?? false
const getServerSnapshot = () => false

export function useStudyReducedMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

// Explicit zero-duration transitions also cover opacity, which MotionConfig's
// reducedMotion setting alone does not disable.
export function useStudyMotion() {
  const reduced = useStudyReducedMotion()
  const transition = { duration: reduced ? 0 : studyDuration.standard, ease: studyEase }
  const fade = {
    initial: reduced ? false : { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: reduced ? 1 : 0, transition: { duration: reduced ? 0 : studyDuration.quick } },
    transition,
  }
  const panel = {
    initial: reduced ? false : { y: 7 },
    animate: { y: 0 },
    exit: { y: 0, transition: { duration: 0 } },
    transition,
  }
  return { reduced, transition, fade, panel }
}
