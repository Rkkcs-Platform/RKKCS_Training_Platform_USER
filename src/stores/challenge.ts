import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  fetchTodayChallenge,
  fetchTodayResult,
  resubmitCodeRequest,
  submitCodeRequest,
} from '@/services/challenge.service'
import type {
  ChallengeBatchType,
  SubmitCodeResponse,
  TodayChallenge,
} from '@/types/challenge'
import type { SubmissionAnswer, SubmissionDetail } from '@/types/submission'

export const useChallengeStore = defineStore('challenge', () => {
  const activeBatchType = ref<ChallengeBatchType>('daily')
  const today = ref<TodayChallenge | null>(null)
  const todayResult = ref<SubmissionDetail | null>(null)
  const isLoading = ref(false)
  const isLoadingResult = ref(false)
  const isSubmitting = ref(false)
  const loadFailed = ref(false)
  const supplementNotReady = ref(false)
  const lastFeedback = ref<'correct' | 'wrong' | null>(null)

  const progressPercent = computed(() => {
    if (!today.value || today.value.totalCodes === 0) return 0
    return Math.round((today.value.correct / today.value.totalCodes) * 100)
  })

  const isCompleted = computed(
    () => today.value?.status === 'completed',
  )

  async function loadToday(batchType: ChallengeBatchType = activeBatchType.value) {
    activeBatchType.value = batchType
    isLoading.value = true
    loadFailed.value = false
    supplementNotReady.value = false

    try {
      const data = await fetchTodayChallenge(batchType)

      if (data.exists === false) {
        today.value = null
        todayResult.value = null
        supplementNotReady.value = true
        return
      }

      today.value = data

      if (today.value.submitted > 0) {
        await loadTodayResult(batchType)
      } else {
        todayResult.value = null
      }
    } catch {
      loadFailed.value = true
      today.value = null
      throw new Error('load failed')
    } finally {
      isLoading.value = false
    }
  }

  async function setBatchType(batchType: ChallengeBatchType) {
    if (activeBatchType.value === batchType && (today.value || supplementNotReady.value)) {
      return
    }
    await loadToday(batchType)
  }

  async function loadTodayResult(batchType: ChallengeBatchType = activeBatchType.value) {
    isLoadingResult.value = true

    try {
      todayResult.value = await fetchTodayResult(batchType)
    } catch {
      todayResult.value = null
    } finally {
      isLoadingResult.value = false
    }
  }

  async function submitCode(code: string) {
    isSubmitting.value = true
    lastFeedback.value = null

    try {
      const result = await submitCodeRequest(code, activeBatchType.value)
      lastFeedback.value = result.isCorrect ? 'correct' : 'wrong'

      if (today.value) {
        today.value = {
          ...today.value,
          submitted: result.submitted,
          correct: result.correct,
          wrong: result.wrong,
          status: result.completed ? 'completed' : 'in_progress',
        }
        if (!todayResult.value && result.submitted > 1) {
          await loadTodayResult(activeBatchType.value)
        } else {
          rememberAnswer(code, result)
        }
      } else {
        await loadToday(activeBatchType.value)
      }

      return result
    } finally {
      isSubmitting.value = false
    }
  }

  function clearFeedback() {
    lastFeedback.value = null
  }

  async function resubmitCode(order: number, code: string) {
    isSubmitting.value = true
    lastFeedback.value = null

    try {
      const result = await resubmitCodeRequest(order, code, activeBatchType.value)
      lastFeedback.value = result.isCorrect ? 'correct' : 'wrong'

      if (today.value) {
        today.value = {
          ...today.value,
          correct: result.correct,
          wrong: result.wrong,
        }
      }

      if (!todayResult.value && result.submitted > 1) {
        await loadTodayResult(activeBatchType.value)
      } else {
        rememberAnswer(code, result)
      }

      return result
    } finally {
      isSubmitting.value = false
    }
  }

  function rememberAnswer(code: string, result: SubmitCodeResponse) {
    const answer: SubmissionAnswer = {
      order: result.order,
      inputCode: (result.inputCode || code).trim().toUpperCase(),
      isCorrect: result.isCorrect,
      submittedAt: result.submittedAt || new Date().toISOString(),
      orderPreview: result.orderPreview,
    }

    if (!todayResult.value) {
      todayResult.value = {
        date: today.value?.date ?? '',
        totalCodes: today.value?.totalCodes ?? result.submitted,
        submitted: result.submitted,
        correct: result.correct,
        wrong: result.wrong,
        accuracy: result.accuracy ?? 0,
        status: result.completed ? 'completed' : 'in_progress',
        startedAt: today.value?.startedAt,
        answers: [answer],
      }
      return
    }

    const answers = todayResult.value.answers.slice()
    const index = answers.findIndex((item) => item.order === result.order)
    if (index >= 0) {
      answers[index] = { ...answers[index], ...answer }
    } else {
      answers.push(answer)
    }

    todayResult.value = {
      ...todayResult.value,
      submitted: result.submitted,
      correct: result.correct,
      wrong: result.wrong,
      accuracy: result.accuracy ?? todayResult.value.accuracy,
      status: result.completed ? 'completed' : todayResult.value.status,
      answers,
    }
  }

  return {
    activeBatchType,
    today,
    todayResult,
    isLoading,
    isLoadingResult,
    isSubmitting,
    loadFailed,
    supplementNotReady,
    lastFeedback,
    progressPercent,
    isCompleted,
    loadToday,
    setBatchType,
    loadTodayResult,
    submitCode,
    resubmitCode,
    clearFeedback,
  }
})
