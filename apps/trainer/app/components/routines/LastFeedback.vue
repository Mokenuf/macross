<script setup lang="ts">
interface LastFeedbackProps {
  clientNanoId: string
}

const { clientNanoId } = defineProps<LastFeedbackProps>()

const { feedback } = useGetLastFeedback(() => clientNanoId)
const { formatDate } = useFormatDate()
const { t } = useI18n()
</script>

<template>
  <UAlert
    v-if="feedback"
    color="primary"
    variant="subtle"
    icon="i-lucide-message-square-quote"
    :title="
      t('routines.wizard.lastFeedback', {
        routine: feedback.name,
        date: formatDate(feedback.clientFeedbackAt),
      })
    "
    :description="feedback.clientFeedback"
    :ui="{ description: 'whitespace-pre-line' }"
  />
</template>
