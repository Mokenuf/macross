import type { AdherencePhase } from '@macross/shared'
import { adherencePhaseSchema } from '@macross/shared'
import { z } from 'zod'

import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'

export default defineEventHandler(async (event): Promise<AdherencePhase[]> => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'No autenticado' })

  const nanoId = getRouterParam(event, 'nanoId')
  if (!nanoId) throw createError({ statusCode: 400, statusMessage: 'Falta el identificador' })

  const client = await serverSupabaseClient(event)

  const { data: target } = await client
    .from('clients')
    .select('id')
    .eq('nano_id', nanoId)
    .is('deleted_at', null)
    .maybeSingle()
  if (!target) throw createError({ statusCode: 404, statusMessage: 'Cliente no encontrado' })

  const { data, error } = await client.rpc('client_training_days', { _client_id: target.id })
  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message ?? 'Error al obtener la adherencia',
    })
  }

  const phases = buildAdherence(toCamelCase<TrainingDays[]>(data ?? []), todayInArgentina())
  return z.array(adherencePhaseSchema).parse(phases)
})
