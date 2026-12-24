import { z } from 'zod'

import { renewalStatusEnum } from './enums'

export const dashboardRenewalSchema = z.object({
  status: renewalStatusEnum,
  client: z.object({
    id: z.uuid(),
    fullName: z.string(),
    nanoId: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  // null = el cliente no tiene fase activa.
  routine: z
    .object({
      name: z.string(),
      nanoId: z.string(),
      weeks: z.number().int(),
      week: z.number().int(),
    })
    .nullable(),
})

export const dashboardSchema = z.object({
  counts: z.object({
    activeClients: z.number().int(),
    totalClients: z.number().int(),
    expiring: z.number().int(),
    finished: z.number().int(),
  }),
  renewals: z.array(dashboardRenewalSchema),
})

export type DashboardRenewal = z.infer<typeof dashboardRenewalSchema>
export type Dashboard = z.infer<typeof dashboardSchema>
