import { z } from 'zod'

import { routineFeedbackSchema } from './routine'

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
  clientFeedback: routineFeedbackSchema.shape.clientFeedback,
})

export type AdherenceWeek = z.infer<typeof adherenceWeekSchema>
export type AdherencePhase = z.infer<typeof adherencePhaseSchema>
