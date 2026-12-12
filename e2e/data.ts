// Precondición del loop, no lo que se prueba: los crea el setup y se reusan entre corridas.
export const EXERCISES = {
  bench: {
    nameEs: 'E2E Press banca',
    nameEn: 'E2E Bench press',
    muscleGroup: 'pecho',
    unit: 'count',
  },
  row: {
    nameEs: 'E2E Remo con barra',
    nameEn: 'E2E Barbell row',
    muscleGroup: 'espalda',
    unit: 'count',
  },
  plank: { nameEs: 'E2E Plancha', nameEn: 'E2E Plank', muscleGroup: 'core', unit: 'time' },
} as const

export type E2EExercise = (typeof EXERCISES)[keyof typeof EXERCISES]
