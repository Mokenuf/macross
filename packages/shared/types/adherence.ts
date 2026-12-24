import { z } from 'zod'

export const adherenceWeekSchema = z.object({
  // Lunes de la semana, YYYY-MM-DD.
  start: z.string(),
  trainedDays: z.number().int(),
  current: z.boolean(),
})

export const adherencePhaseSchema = z.object({
  routineId: z.uuid(),
  name: z.string(),
  daysPerWeek: z.number().int(),
  weeks: z.array(adherenceWeekSchema),
})

export type AdherenceWeek = z.infer<typeof adherenceWeekSchema>
export type AdherencePhase = z.infer<typeof adherencePhaseSchema>
