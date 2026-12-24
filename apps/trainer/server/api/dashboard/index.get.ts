import type { Dashboard } from '@macross/shared'
import { dashboardSchema, RenewalStatuses } from '@macross/shared'

import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'

const progressSelect = `
  client_id, name, nano_id, weeks,
  days:routine_days(
    blocks:routine_blocks(
      schemes:routine_block_schemes(week_number, sets),
      exercises:routine_exercises(
        optional,
        schemes:routine_exercise_schemes(
          week_number,
          logs:workout_logs(completed)
        )
      )
    )
  )
`

export default defineEventHandler(async (event): Promise<Dashboard> => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'No autenticado' })

  const client = await serverSupabaseClient(event)

  const { data: caller } = await client.from('trainers').select('role').eq('id', user.sub).single()
  if (!caller) throw createError({ statusCode: 403, statusMessage: 'No autorizado' })

  let activeClientsQuery = client
    .from('clients')
    .select('id, full_name, nano_id, avatar_url')
    .is('deleted_at', null)
  let totalClientsQuery = client.from('clients').select('*', { count: 'exact', head: true })

  // Scoping: el trainer solo ve los suyos; el manager, todos.
  if (caller.role === 'trainer') {
    activeClientsQuery = activeClientsQuery.eq('trainer_id', user.sub)
    totalClientsQuery = totalClientsQuery.eq('trainer_id', user.sub)
  }

  const [activeClients, totalClients, routines, unassigned] = await Promise.all([
    activeClientsQuery,
    totalClientsQuery,
    client
      .from('routines')
      .select(progressSelect)
      .eq('active', true)
      .eq('is_template', false)
      .is('deleted_at', null)
      .is('days.deleted_at', null)
      .is('days.blocks.deleted_at', null)
      .is('days.blocks.exercises.deleted_at', null)
      .eq('days.blocks.exercises.schemes.logs.completed', true)
      .is('days.blocks.exercises.schemes.logs.deleted_at', null),
    client.rpc('clients_without_active_routine'),
  ])

  const error = activeClients.error ?? totalClients.error ?? routines.error ?? unassigned.error
  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message ?? 'Error al obtener el dashboard',
    })
  }

  const clients = toCamelCase<DashboardClient[]>(activeClients.data ?? [])
  const renewals = buildRenewals(
    clients,
    toCamelCase<DashboardRoutine[]>(routines.data ?? []),
    unassigned.data ?? [],
  )

  return dashboardSchema.parse({
    counts: {
      activeClients: clients.length,
      totalClients: totalClients.count ?? 0,
      expiring: renewals.filter(row => row.status === RenewalStatuses.expiring).length,
      finished: renewals.filter(row => row.status === RenewalStatuses.finished).length,
    },
    renewals,
  })
})
