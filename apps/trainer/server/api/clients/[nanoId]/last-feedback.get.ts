import type { ClientLastFeedback } from '@macross/shared'
import { clientLastFeedbackSchema } from '@macross/shared'

import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'

export default defineEventHandler(async (event): Promise<ClientLastFeedback | null> => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'No autenticado' })

  const nanoId = getRouterParam(event, 'nanoId')
  if (!nanoId) throw createError({ statusCode: 400, statusMessage: 'Falta el identificador' })

  const client = await serverSupabaseClient(event)

  // Sin filtrar deleted_at: lo que dijo de una fase borrada sigue sirviendo para armar la próxima.
  const { data, error } = await client
    .from('routines')
    .select('name, client_feedback, client_feedback_at, client:clients!client_id!inner(nano_id)')
    .eq('client.nano_id', nanoId)
    .not('client_feedback', 'is', null)
    .order('client_feedback_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message ?? 'Error al obtener el comentario del cliente',
    })
  }

  return data ? clientLastFeedbackSchema.parse(toCamelCase<ClientLastFeedback>(data)) : null
})
