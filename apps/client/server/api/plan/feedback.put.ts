import type { RoutineFeedback } from '@macross/shared'
import { routineFeedbackSchema, saveRoutineFeedbackSchema } from '@macross/shared'

import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'

const RLS_VIOLATION = '42501'

export default defineEventHandler(async (event): Promise<RoutineFeedback> => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'No autenticado' })

  const body = await readValidatedBody(event, saveRoutineFeedbackSchema.parse)

  const client = await serverSupabaseClient(event)

  const { data, error } = await client
    .rpc('save_routine_feedback', { _routine_id: body.routineId, _feedback: body.feedback })
    .single()

  // La fase ya no es la activa (el entrenador armó otra) o la cuenta está desactivada.
  if (error?.code === RLS_VIOLATION) {
    throw createError({ statusCode: 403, statusMessage: 'Esta fase ya no está activa' })
  }
  if (error) {
    throw createError({ statusCode: 500, statusMessage: 'No se pudo guardar tu comentario' })
  }

  return routineFeedbackSchema.parse(toCamelCase<RoutineFeedback>(data))
})
