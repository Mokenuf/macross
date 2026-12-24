import { z } from 'zod'

import { adherenceWeekSchema } from './adherence'
import type { BaseResponse } from './base-response'
import { queryParamsSchema, type BaseFilters } from './query-params'

export const trackingWeekSchema = adherenceWeekSchema
  .pick({ trainedDays: true })
  .extend({ daysPerWeek: z.number().int() })

export const trackingRowSchema = z.object({
  client: z.object({
    id: z.uuid(),
    fullName: z.string(),
    nanoId: z.string(),
    avatarUrl: z.string().nullable(),
    trainer: z.object({ fullName: z.string() }).nullable(),
  }),
  routineName: z.string().nullable(),
  // Una por cada semana de `weeks`; null = esa semana no tenía una fase empezada.
  weeks: z.array(trackingWeekSchema.nullable()),
})

export const trackingQueryParamsSchema = queryParamsSchema
  .pick({ page: true, limit: true, search: true })
  .extend({
    trainerId: z.preprocess(val => (val === '' ? undefined : val), z.uuid().optional()),
  })

export type TrackingWeek = z.infer<typeof trackingWeekSchema>
export type TrackingRow = z.infer<typeof trackingRowSchema>
export type TrackingQueryParams = z.infer<typeof trackingQueryParamsSchema>

export type TrackingFilters = Pick<BaseFilters, 'page' | 'limit' | 'search'> & {
  trainerId: string | ''
}

export interface TrackingResponse extends BaseResponse<TrackingRow> {
  // Lunes de cada semana, YYYY-MM-DD, de la más vieja a la actual.
  weeks: string[]
}
