import type { TrackingQueryParams, TrackingResponse } from '@macross/shared'
import { trackingQueryParamsSchema, trackingRowSchema } from '@macross/shared'
import { z } from 'zod'

import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'

export default defineEventHandler(async (event): Promise<TrackingResponse> => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'No autenticado' })

  const { page, limit, search, trainerId } = await getValidatedQuery<TrackingQueryParams>(
    event,
    trackingQueryParamsSchema.parse,
  )
  const client = await serverSupabaseClient(event)

  const { data: caller } = await client.from('trainers').select('role').eq('id', user.sub).single()
  if (!caller) throw createError({ statusCode: 403, statusMessage: 'No autorizado' })

  const from = (page - 1) * limit

  let clientsQuery = client
    .from('clients')
    .select('id, full_name, nano_id, avatar_url, trainer:trainers!trainer_id(full_name)', {
      count: 'exact',
    })
    .is('deleted_at', null)
    .order('full_name')
    // Desempate: sin él, dos homónimos pueden repetirse o faltar entre páginas.
    .order('id')
    .range(from, from + limit - 1)

  // Scoping: el trainer solo ve los suyos; el manager puede filtrar por trainer.
  if (caller.role === 'trainer') {
    clientsQuery = clientsQuery.eq('trainer_id', user.sub)
  } else if (trainerId) {
    clientsQuery = clientsQuery.eq('trainer_id', trainerId)
  }

  if (search) {
    clientsQuery = clientsQuery.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`)
  }

  const { data: clients, error: clientsError, count } = await clientsQuery
  if (clientsError) {
    throw createError({
      statusCode: 500,
      statusMessage: clientsError.message ?? 'Error al obtener el seguimiento',
    })
  }

  const today = todayInArgentina()
  const weeks = trackedWeeks(today)
  const clientIds = clients.map(row => row.id)

  const [routines, trainingDays] = await Promise.all([
    client
      .from('routines')
      .select('client_id, name')
      .eq('active', true)
      .eq('is_template', false)
      .is('deleted_at', null)
      .in('client_id', clientIds),
    client.rpc('client_training_days', { _since: weeks[0] }).in('client_id', clientIds),
  ])

  const error = routines.error ?? trainingDays.error
  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message ?? 'Error al obtener el seguimiento',
    })
  }

  const rows = buildTracking(
    toCamelCase<TrackingClient[]>(clients),
    toCamelCase<ActiveRoutine[]>(routines.data ?? []),
    toCamelCase<({ clientId: string } & TrainingDays)[]>(trainingDays.data ?? []),
    today,
  )

  const total = count ?? 0
  return {
    weeks,
    rows: z.array(trackingRowSchema).parse(rows),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
})
