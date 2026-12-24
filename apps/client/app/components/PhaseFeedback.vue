<script setup lang="ts">
import type { Routine } from '@macross/shared'
import { ROUTINE_FEEDBACK_MAX } from '@macross/shared'

interface PhaseFeedbackProps {
  routine: Routine
}

const { routine } = defineProps<PhaseFeedbackProps>()

const { pending, save } = useSaveFeedback()
const { t } = useI18n()

const draft = ref(routine.clientFeedback ?? '')
const fieldId = useId()

const saved = computed(() => routine.clientFeedback ?? '')
const isDirty = computed(() => draft.value.trim() !== saved.value)
</script>

<template>
  <form
    class="bg-muted ring-accented space-y-3 rounded-xl p-4 ring-1"
    @submit.prevent="save(routine.id, draft)"
  >
    <div class="space-y-1">
      <label :for="fieldId" class="text-default font-semibold">{{
        t('plan.feedback.title')
      }}</label>
      <p class="text-muted text-sm">{{ t('plan.feedback.description') }}</p>
    </div>
    <UTextarea
      :id="fieldId"
      v-model="draft"
      :maxlength="ROUTINE_FEEDBACK_MAX"
      :placeholder="t('plan.feedback.placeholder')"
      :rows="4"
      size="xl"
      class="w-full"
    />
    <p v-if="saved && !isDirty" class="text-secondary flex items-center gap-1.5 text-sm">
      <UIcon name="i-lucide-check" class="size-4 shrink-0" />
      {{ t('plan.feedback.saved') }}
    </p>
    <UButton
      v-else
      type="submit"
      :label="t('plan.feedback.save')"
      :disabled="!isDirty"
      :loading="pending"
      size="xl"
      block
    />
  </form>
</template>
