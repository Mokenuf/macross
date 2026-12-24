import type {
  LastWorkoutQueryParams,
  RoutineBlock,
  RoutineDay,
  RoutineExercise,
} from '@macross/shared'
import { blockSchemeForWeek, schemeForWeek, weekBlocks } from '@macross/shared'

export function dayExercises(day: RoutineDay, week: number) {
  return weekBlocks(day, week).flatMap(block => block.exercises)
}

export type SessionStep = { block: RoutineBlock; exercise: RoutineExercise; set: number }
export type UpNextItem = { exercise: RoutineExercise; session: LastWorkoutQueryParams }

// El día se recorre por ronda, no por ejercicio: en una superserie A+B, A₁ → B₁ → A₂ → B₂.
export function sessionSteps(day: RoutineDay, week: number): SessionStep[] {
  return weekBlocks(day, week).flatMap(block => {
    const rounds = blockSchemeForWeek(block, week)?.sets ?? 0
    return Array.from({ length: rounds }, (_, i) =>
      block.exercises.map(exercise => ({ block, exercise, set: i + 1 })),
    ).flat()
  })
}

export function isStepDone(step: SessionStep, week: number) {
  return !!schemeForWeek(step.exercise, week)?.logs?.some(
    log => log.setNumber === step.set && log.completed,
  )
}

// Hacia adelante y recién después desde el principio: un paso salteado no vuelve tras cada serie.
export function nextPendingStep(
  steps: SessionStep[],
  week: number,
  after?: { slotId: string; set: number },
) {
  const from = after
    ? steps.findIndex(step => step.exercise.id === after.slotId && step.set === after.set)
    : -1
  const ordered = [...steps.slice(from + 1), ...steps.slice(0, from + 1)]

  return ordered.find(step => !isStepDone(step, week)) ?? null
}

// Dentro de la ronda va la transición (null = directo); al cerrarla, el descanso.
export function pauseAfter(current: SessionStep, next: SessionStep | null, week: number) {
  const rounds = blockSchemeForWeek(current.block, week)
  const sameRound = !!next && next.block.id === current.block.id && next.set === current.set

  return sameRound
    ? { kind: 'transition' as const, seconds: rounds?.transitionSeconds ?? null }
    : { kind: 'rest' as const, seconds: rounds?.restSeconds ?? null }
}

// Entre series del mismo bloque ya está todo armado: solo se prepara lo que viene en otro.
export function upNextBlock(currentBlockId: string, next: SessionStep | null) {
  if (!next || next.block.id === currentBlockId) return null
  return next.block
}

export function exerciseOccurrence(exercises: RoutineExercise[], slotId: string) {
  const slotPosition = exercises.findIndex(exercise => exercise.id === slotId)
  if (slotPosition < 0) return 0
  const previous = exercises.slice(0, slotPosition)
  return previous.filter(exercise => exercise.exerciseId === exercises[slotPosition]?.exerciseId)
    .length
}
