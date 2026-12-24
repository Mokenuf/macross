import type { CreateRoutine, Routine, RoutineExerciseScheme } from '@macross/shared'
import { expect, type APIRequestContext } from '@playwright/test'

import type { E2EExercise } from './data'
import { ACCOUNTS, CLIENT_URL, TRAINER_URL } from './env'

export async function rows<T>(
  request: APIRequestContext,
  path: string,
  params: Record<string, string | number> = {},
): Promise<T[]> {
  const response = await request.get(`${TRAINER_URL}${path}`, { params: { limit: 100, ...params } })
  expect(response.ok(), await response.text()).toBe(true)
  return ((await response.json()) as { rows: T[] }).rows
}

export async function e2eClientId(request: APIRequestContext) {
  const clients = await rows<{ id: string; email: string }>(request, '/api/clients')
  const client = clients.find(c => c.email === ACCOUNTS.client)
  expect(client, `falta ${ACCOUNTS.client} en el seed`).toBeTruthy()
  return client!.id
}

async function exerciseId(request: APIRequestContext, exercise: E2EExercise) {
  const exercises = await rows<{ id: string; nameEs: string }>(request, '/api/exercises', {
    search: exercise.nameEs,
  })
  const found = exercises.find(e => e.nameEs === exercise.nameEs)
  expect(found, `falta ${exercise.nameEs}: lo crea el proyecto setup`).toBeTruthy()
  return found!.id
}

// Precondición, no lo que se prueba: el wizard ya lo recorre el loop. Activa en el cliente e2e,
// 1 día, una serie por semana. Un bloque por lista: con un ejercicio es un single, con más, superserie.
export async function createActiveRoutine(
  request: APIRequestContext,
  name: string,
  blocks: E2EExercise[][],
  reps: string,
) {
  const payload: CreateRoutine = {
    name,
    clientId: await e2eClientId(request),
    daysPerWeek: 1,
    weeks: 4,
    isTemplate: false,
    activate: true,
    days: [
      {
        blocks: await Promise.all(
          blocks.map(async exercises => ({
            type: exercises.length > 1 ? ('superset' as const) : ('single' as const),
            schemes: WEEKS.map(weekNumber => ({ weekNumber, sets: 1, restSeconds: 60 })),
            exercises: await Promise.all(
              exercises.map(async exercise => ({
                exerciseId: await exerciseId(request, exercise),
                optional: false,
                schemes: WEEKS.map(weekNumber => ({ weekNumber, reps })),
              })),
            ),
          })),
        ),
      },
    ],
  }
  const response = await request.post(`${TRAINER_URL}/api/routines`, { data: payload })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()) as Routine
}

export async function getRoutine(request: APIRequestContext, nanoId: string) {
  const response = await request.get(`${TRAINER_URL}/api/routines/${nanoId}`)
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()) as Routine
}

export function firstExerciseSchemes(routine: Routine): RoutineExerciseScheme[] {
  const schemes = routine.days?.[0]?.blocks[0]?.exercises[0]?.schemes
  expect(schemes, `${routine.name} no tiene ejercicios`).toBeTruthy()
  return schemes!
}

// Con la sesión del cliente: la RLS solo le deja escribir sus propios logs.
export async function logCompletedSet(
  clientRequest: APIRequestContext,
  routineExerciseSchemeId: string,
  weightKg?: number,
) {
  const response = await clientRequest.post(`${CLIENT_URL}/api/workout-logs`, {
    data: { routineExerciseSchemeId, setNumber: 1, weightKg, actualReps: 10, completed: true },
  })
  expect(response.ok(), await response.text()).toBe(true)
}

const WEEKS = [1, 2, 3, 4]
