<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { AlertTriangle, CheckCircle2, CornerDownLeft, ExternalLink, Hash, Loader2, Pencil, RefreshCw, Search, Upload, Volume2, VolumeX, X, XCircle } from 'lucide-vue-next'
import logoUrl from '@/assets/logo.png'
import { useI18n } from 'vue-i18n'
import {
  formatDisplayTime,
  showChallengeLoadFailed,
  showSubmitFailed,
  showSubmitResult,
} from '@/common'
import { PAGE_LABELS } from '@/common/constants/messages'
import { getErrorMessage } from '@/common/utils/error'
import PageLoading from '@/components/shared/PageLoading.vue'
import ProgressBar from '@/components/shared/ProgressBar.vue'
import SectionCard from '@/components/shared/SectionCard.vue'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { fetchOrderByTransactionCode } from '@/services/order.service'
import { useChallengeStore } from '@/stores/challenge'
import { useAuthStore } from '@/stores/auth'

const { t, locale } = useI18n()
const router = useRouter()
const labels = PAGE_LABELS.challenge
const challengeStore = useChallengeStore()
const authStore = useAuthStore()
const codeInputRef = ref<HTMLInputElement | null>(null)
const codeInput = ref('')
const isUploading = ref(false)
const navigatingCode = ref<string | null>(null)
const showCompletedDialog = ref(false)
const lastSubmitFeedback = ref<{ isCorrect: boolean, code: string, message: string } | null>(null)
const listFilter = ref<'all' | 'correct' | 'wrong'>('all')
const listSearch = ref('')
const recentHighlightedCode = ref<string | null>(null)
let recentHighlightTimer: ReturnType<typeof setTimeout> | null = null
const soundEnabled = ref(typeof localStorage !== 'undefined' ? localStorage.getItem('rkkcs_sound_enabled') !== 'false' : true)

// Track inline edit state for wrong answers in the list
const editingAnswers = reactive<Record<number, { code: string, loading: boolean }>>({})

const normalizedCode = computed(() =>
  codeInput.value.replace(/\s+/g, '').toUpperCase(),
)

const hasInvalidChars = computed(() =>
  /[^A-Za-z0-9\s]/.test(codeInput.value),
)

const isDuplicateCode = computed(() => {
  if (!normalizedCode.value || !challengeStore.todayResult?.answers.length) {
    return false
  }
  return challengeStore.todayResult.answers.some(
    (answer) =>
      answer.isCorrect
      && answer.inputCode.trim().toUpperCase() === normalizedCode.value,
  )
})

const duplicateWrongAnswer = computed(() => {
  if (!normalizedCode.value || !challengeStore.todayResult?.answers.length) {
    return null
  }
  return (
    challengeStore.todayResult.answers.find(
      (answer) =>
        !answer.isCorrect
        && answer.inputCode.trim().toUpperCase() === normalizedCode.value,
    ) ?? null
  )
})

const remaining = computed(() => {
  if (!challengeStore.today) return 0
  return Math.max(challengeStore.today.totalCodes - challengeStore.today.submitted, 0)
})

const hasWrongCodes = computed(() => {
  return (challengeStore.today?.wrong ?? 0) > 0
})

const isTrulyCompleted = computed(() => {
  return challengeStore.isCompleted && !hasWrongCodes.value
})

const isPendingReview = computed(() => {
  return challengeStore.isCompleted && hasWrongCodes.value
})

const batchStatusTone = computed(() => {
  if (isTrulyCompleted.value) return 'success'
  if (isPendingReview.value) return 'pending'
  return 'in_progress'
})

const batchStatusLabel = computed(() => {
  if (isTrulyCompleted.value) return t('transactions.statusDone')
  if (isPendingReview.value) return t('transactions.statusNeedsReview')
  return t('transactions.statusWorking')
})

const isResubmitting = computed(() =>
  Object.values(editingAnswers).some((item) => item.loading),
)

const isSubmitBusy = computed(() => isResubmitting.value)

const submitBusyLabel = computed(() => t('transactions.resubmitting'))

const totalReceivedAmount = computed(() => {
  const answers = challengeStore.todayResult?.answers ?? []
  return answers.reduce((sum, answer) => {
    if (!answer.isCorrect) return sum
    return sum + (answer.orderPreview?.amount ?? 0)
  }, 0)
})

const uploadedListDescription = computed(() => {
  const base = t('transactions.uploadedListDescription', {
    correct: challengeStore.today?.correct ?? 0,
    wrong: challengeStore.today?.wrong ?? 0,
  })
  if (totalReceivedAmount.value > 0) {
    return `${base} · ${t('transactions.shiftTotal', { amount: formatYen(totalReceivedAmount.value) })}`
  }
  return base
})

function formatChallengeDate(dateStr?: string) {
  if (!dateStr) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!match) return dateStr
  const [, year, month, day] = match
  return locale.value === 'vi' ? `${day}/${month}/${year}` : `${year}/${month}/${day}`
}

const filteredAnswers = computed(() => {
  const answers = (challengeStore.todayResult?.answers ?? []).slice().reverse()
  const query = listSearch.value.trim().toLowerCase()

  return answers.filter((answer) => {
    if (listFilter.value === 'correct' && !answer.isCorrect) return false
    if (listFilter.value === 'wrong' && answer.isCorrect) return false
    if (!query) return true

    return (
      answer.inputCode.toLowerCase().includes(query)
      || (answer.orderPreview?.orderCode?.toLowerCase().includes(query) ?? false)
      || (answer.orderPreview?.customerName?.toLowerCase().includes(query) ?? false)
      || (answer.orderPreview?.productName?.toLowerCase().includes(query) ?? false)
    )
  })
})

async function loadChallenge() {
  try {
    await challengeStore.loadToday()
  } catch {
    showChallengeLoadFailed()
  }
}

async function switchBatchType(batchType: 'daily' | 'supplement') {
  codeInput.value = ''
  lastSubmitFeedback.value = null
  listFilter.value = 'all'
  listSearch.value = ''
  try {
    await challengeStore.setBatchType(batchType)
  } catch {
    showChallengeLoadFailed()
  }
}

onMounted(() => {
  void loadChallenge()
})

function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  try {
    localStorage.setItem('rkkcs_sound_enabled', String(soundEnabled.value))
  } catch {
    // Ignore storage errors
  }
}

function playFeedbackSound(isCorrect: boolean) {
  if (!soundEnabled.value || typeof window === 'undefined') return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.connect(gain)
    gain.connect(ctx.destination)

    if (isCorrect) {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, now)
      osc.frequency.setValueAtTime(1174.66, now + 0.06)
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
      osc.start(now)
      osc.stop(now + 0.16)
    } else {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(280, now)
      osc.frequency.setValueAtTime(210, now + 0.08)
      gain.gain.setValueAtTime(0.1, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2)
      osc.start(now)
      osc.stop(now + 0.2)
    }

    osc.onended = () => {
      void ctx.close()
    }
  } catch {
    // Ignore audio errors when blocked by browser autoplay policy
  }
}

function markRecentCode(code: string) {
  recentHighlightedCode.value = code.toUpperCase()
  if (recentHighlightTimer) clearTimeout(recentHighlightTimer)
  recentHighlightTimer = setTimeout(() => {
    recentHighlightedCode.value = null
  }, 2200)
}

function triggerHaptic(isCorrect: boolean) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(isCorrect ? 30 : [40, 40, 40])
  }
}

async function handleUpload() {
  const code = normalizedCode.value
  if (!code || hasInvalidChars.value || challengeStore.isCompleted || isUploading.value) {
    return
  }

  isUploading.value = true

  try {
    const result = await challengeStore.submitCode(code)
    const message = result.isCorrect
      ? receivedMessage(code)
      : t('transactions.lastSubmittedWrong', { code })

    triggerHaptic(result.isCorrect)
    playFeedbackSound(result.isCorrect)
    markRecentCode(code)
    lastSubmitFeedback.value = { isCorrect: result.isCorrect, code, message }
    showSubmitResult(result.isCorrect, receivedMessage(code))
    codeInput.value = ''

    if (result.completed && result.wrong === 0) {
      showCompletedDialog.value = true
    }
  } catch (error) {
    triggerHaptic(false)
    playFeedbackSound(false)
    showSubmitFailed(getErrorMessage(error))
  } finally {
    isUploading.value = false
    if (!challengeStore.isCompleted) {
      await nextTick()
      codeInputRef.value?.focus()
    }
  }
}

function clearCodeInput() {
  codeInput.value = ''
  codeInputRef.value?.focus()
}

function startEditAnswer(order: number, currentCode: string) {
  editingAnswers[order] = { code: currentCode, loading: false }
}

function cancelEditAnswer(order: number) {
  delete editingAnswers[order]
}

async function handleResubmitFromList(order: number) {
  const edit = editingAnswers[order]
  if (!edit || !edit.code.trim() || edit.loading) return

  edit.loading = true

  try {
    const result = await challengeStore.resubmitCode(order, edit.code.trim())
    showSubmitResult(result.isCorrect, receivedMessage(edit.code.trim()))

    if (result.isCorrect) {
      delete editingAnswers[order]
      if (result.completed && result.wrong === 0) {
        showCompletedDialog.value = true
      }
    } else {
      edit.loading = false
      // Keep editing state so user can try again
    }
  } catch (error) {
    edit.loading = false
    showSubmitFailed(getErrorMessage(error))
  }
}

function formatYen(amount?: number) {
  if (amount == null) return ''
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency: 'JPY',
    maximumFractionDigits: 0,
  }).format(amount)
}

function receivedMessage(code: string) {
  const preview = challengeStore.todayResult?.answers.find(
    (answer) => answer.inputCode.toUpperCase() === code.toUpperCase(),
  )?.orderPreview
  if (preview?.customerName) {
    return t('transactions.receivedToast', {
      name: preview.customerName,
      amount: formatYen(preview.amount),
    })
  }
  return t('transactions.receivedToastPlain')
}

async function navigateToOrder(code: string, orderId?: string) {
  if (navigatingCode.value) return
  navigatingCode.value = code

  if (orderId) {
    try {
      await router.push({ name: 'order-detail', params: { id: orderId } })
      return
    } finally {
      navigatingCode.value = null
    }
  }

  const maxRetries = 3
  const delayMs = 1000

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const order = await fetchOrderByTransactionCode(code)
      await router.push({ name: 'order-detail', params: { id: order.id } })
      return
    } catch {
      // Order may not be created yet — wait and retry
      if (attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, delayMs))
      }
    }
  }

  navigatingCode.value = null
}
</script>

<template>
  <div class="relative space-y-5">
    <div class="inline-flex w-full rounded-xl border bg-muted/40 p-1 sm:w-auto">
      <button
        type="button"
        :class="[
          'flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors sm:flex-none',
          challengeStore.activeBatchType === 'daily'
            ? 'bg-background text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground',
        ]"
        @click="switchBatchType('daily')"
      >
        {{ t('transactions.tabDaily') }}
      </button>
      <button
        type="button"
        :class="[
          'flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors sm:flex-none',
          challengeStore.activeBatchType === 'supplement'
            ? 'bg-background text-sky-700 shadow-xs'
            : 'text-muted-foreground hover:text-foreground',
        ]"
        @click="switchBatchType('supplement')"
      >
        {{ t('transactions.tabSupplement') }}
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="isSubmitBusy"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-sm"
        role="status"
        aria-live="polite"
      >
        <PageLoading
          compact
          :label="submitBusyLabel"
        />
      </div>
    </Teleport>

    <PageLoading v-if="challengeStore.isLoading" />

    <div
      v-else-if="challengeStore.loadFailed"
      class="rounded-xl border border-dashed p-10 text-center"
    >
      <p class="font-medium">{{ labels.loadFailedTitle }}</p>
      <p class="mt-2 text-sm text-muted-foreground">{{ labels.loadFailedHint }}</p>
      <Button variant="outline" class="mt-4" @click="loadChallenge">
        {{ labels.retry }}
      </Button>
    </div>

    <div
      v-else-if="challengeStore.supplementNotReady"
      class="rounded-xl border border-dashed bg-card p-10 text-center"
    >
      <p class="font-medium">{{ t('transactions.supplementNotReadyTitle') }}</p>
      <Button variant="outline" class="mt-4 gap-1.5" @click="loadChallenge">
        <RefreshCw class="size-4" />
        {{ t('transactions.reloadBatch') }}
      </Button>
    </div>

    <div
      v-else-if="challengeStore.today"
      class="space-y-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0"
    >
      <div class="space-y-5 lg:sticky lg:top-6 lg:col-span-5">
      <!-- Mobile compact progress header so the code input stays near the top -->
      <div class="rounded-2xl border bg-card p-3.5 shadow-xs sm:hidden">
        <div class="flex items-center justify-between gap-2">
          <StatusBadge
            :status="batchStatusTone"
            :label="batchStatusLabel"
          />
          <span class="text-xs font-medium text-muted-foreground">
            {{ formatChallengeDate(challengeStore.today.date) }}
          </span>
        </div>
        <div class="mt-2.5 flex items-center justify-between text-xs">
          <span class="font-medium text-foreground">
            {{
              isPendingReview
                ? t('transactions.compactProgressReview', {
                  correct: challengeStore.today.correct,
                  total: challengeStore.today.totalCodes,
                  wrong: challengeStore.today.wrong,
                })
                : t('transactions.compactProgress', {
                  correct: challengeStore.today.correct,
                  total: challengeStore.today.totalCodes,
                  remaining,
                })
            }}
          </span>
          <span class="font-semibold tabular-nums text-sky-700">
            {{ challengeStore.progressPercent }}%
          </span>
        </div>
        <ProgressBar class="mt-1.5" :percent="challengeStore.progressPercent" />
      </div>

      <SectionCard
        class="hidden sm:block"
        :title="t('transactions.todayTitle')"
        :description="t('transactions.batchDescription')"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <StatusBadge
            :status="batchStatusTone"
            :label="batchStatusLabel"
          />
          <p class="text-base text-muted-foreground">
            {{ formatChallengeDate(challengeStore.today.date) }}
          </p>
        </div>

        <div class="mt-5 grid grid-cols-3 items-stretch gap-2 sm:gap-3">
          <div class="flex min-h-[5.75rem] flex-col rounded-xl border bg-muted/40 p-2.5 text-center sm:min-h-0 sm:p-3">
            <p class="min-h-8 text-[11px] leading-tight text-muted-foreground sm:min-h-0 sm:text-sm">
              {{ t('transactions.totalNeeded') }}
            </p>
            <p class="mt-auto pt-1 text-2xl font-bold tabular-nums sm:text-3xl">
              {{ challengeStore.today.totalCodes }}
            </p>
          </div>
          <div class="flex min-h-[5.75rem] flex-col rounded-xl border border-sky-200 bg-sky-50 p-2.5 text-center sm:min-h-0 sm:p-3">
            <p class="min-h-8 text-[11px] leading-tight text-sky-700 sm:min-h-0 sm:text-sm">
              {{ t('transactions.uploaded') }}
            </p>
            <p class="mt-auto pt-1 text-2xl font-bold tabular-nums text-sky-800 sm:text-3xl">
              {{ challengeStore.today.correct }}
            </p>
          </div>
          <div class="flex min-h-[5.75rem] flex-col rounded-xl border bg-muted/40 p-2.5 text-center sm:min-h-0 sm:p-3">
            <p class="min-h-8 text-[11px] leading-tight text-muted-foreground sm:min-h-0 sm:text-sm">
              {{ t('transactions.remaining') }}
            </p>
            <p class="mt-auto pt-1 text-2xl font-bold tabular-nums sm:text-3xl">
              {{ remaining }}
            </p>
          </div>
        </div>

        <div class="mt-5 space-y-2">
          <div class="flex items-center justify-between text-sm">
            <span class="text-muted-foreground">{{ t('transactions.progress') }}</span>
            <span class="font-medium">{{ challengeStore.progressPercent }}%</span>
          </div>
          <ProgressBar :percent="challengeStore.progressPercent" />
        </div>
      </SectionCard>

      <SectionCard
        v-if="!challengeStore.isCompleted"
        :title="t('transactions.inputTitle')"
        :description="t('transactions.inputDescription')"
      >
        <form class="space-y-2.5" @submit.prevent="handleUpload">
          <div class="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
            <div class="relative flex-1">
              <Hash
                class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-sky-500/80"
              />
              <input
                ref="codeInputRef"
                v-model="codeInput"
                type="text"
                inputmode="text"
                autocapitalize="characters"
                autocomplete="off"
                autocorrect="off"
                spellcheck="false"
                enterkeyhint="send"
                :placeholder="t('transactions.codePlaceholder')"
                :disabled="isUploading"
                :class="[
                  'h-12 w-full rounded-xl border-2 bg-sky-50/50 pr-10 pl-10 font-mono text-lg font-semibold uppercase tracking-[0.2em] shadow-xs outline-none transition-all placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground/70 focus-visible:bg-background focus-visible:ring-3 disabled:cursor-not-allowed disabled:border-input disabled:bg-muted disabled:opacity-60',
                  hasInvalidChars
                    ? 'border-rose-400 bg-rose-50/40 focus-visible:border-rose-500 focus-visible:ring-rose-500/20'
                    : isDuplicateCode || duplicateWrongAnswer
                      ? 'border-amber-400 focus-visible:border-amber-500 focus-visible:ring-amber-500/20'
                      : 'border-sky-300 focus-visible:border-sky-500 focus-visible:ring-sky-500/20',
                ]"
              >
              <button
                v-if="codeInput && !isUploading"
                type="button"
                :aria-label="t('transactions.clearCode')"
                :title="t('transactions.clearCode')"
                class="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                @mousedown.prevent
                @click="clearCodeInput"
              >
                <X class="size-4" />
              </button>
            </div>

            <Button
              type="submit"
              class="h-12 w-full shrink-0 gap-2 px-6 text-base font-medium shadow-xs sm:w-auto sm:min-w-40"
              :disabled="!normalizedCode || hasInvalidChars || isUploading"
              @mousedown.prevent
            >
              <Loader2 v-if="isUploading" class="size-4 animate-spin" />
              <Upload v-else class="size-4" />
              <span>
                {{
                  isUploading
                    ? t('transactions.uploadingDesktop')
                    : t('transactions.uploadCodeDesktop')
                }}
              </span>
            </Button>
          </div>

          <div class="flex min-h-6 flex-wrap items-center justify-between gap-2 px-0.5 text-xs">
            <p
              v-if="hasInvalidChars"
              class="flex items-center gap-1.5 font-medium text-rose-600"
            >
              <XCircle class="size-3.5 shrink-0" />
              <span>{{ t('transactions.invalidCharsHint') }}</span>
            </p>
            <p
              v-else-if="isDuplicateCode"
              class="flex items-center gap-1.5 font-medium text-amber-600"
            >
              <AlertTriangle class="size-3.5 shrink-0" />
              <span>{{ t('transactions.duplicateCodeHint') }}</span>
            </p>
            <p
              v-else-if="duplicateWrongAnswer"
              class="flex items-center gap-1.5 font-medium text-amber-600"
            >
              <AlertTriangle class="size-3.5 shrink-0" />
              <span>{{ t('transactions.duplicateWrongHint', { order: duplicateWrongAnswer.order }) }}</span>
            </p>
            <div
              v-else-if="lastSubmitFeedback"
              :class="[
                'inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium',
                lastSubmitFeedback.isCorrect
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700',
              ]"
            >
              <CheckCircle2 v-if="lastSubmitFeedback.isCorrect" class="size-3.5 shrink-0" />
              <XCircle v-else class="size-3.5 shrink-0" />
              <span class="truncate">{{ lastSubmitFeedback.message }}</span>
            </div>
            <p
              v-else
              class="hidden items-center gap-1.5 text-muted-foreground sm:inline-flex"
            >
              <CornerDownLeft class="size-3.5" />
              <span>{{ t('transactions.enterHint') }}</span>
            </p>

            <div class="ml-auto flex items-center gap-3">
              <span
                v-if="normalizedCode"
                class="font-mono text-[11px] tabular-nums text-muted-foreground"
              >
                {{ t('transactions.charCount', { count: normalizedCode.length }) }}
              </span>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                :aria-label="soundEnabled ? t('transactions.soundOn') : t('transactions.soundOff')"
                :title="soundEnabled ? t('transactions.soundOn') : t('transactions.soundOff')"
                @mousedown.prevent
                @click="toggleSound"
              >
                <Volume2 v-if="soundEnabled" class="size-3.5 text-sky-600" />
                <VolumeX v-else class="size-3.5" />
                <span class="hidden sm:inline">{{ soundEnabled ? t('transactions.soundOn') : t('transactions.soundOff') }}</span>
              </button>
            </div>
          </div>
        </form>
      </SectionCard>

      <p
        v-else-if="isTrulyCompleted"
        class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-medium text-emerald-700"
      >
        {{ labels.completedBanner }}
      </p>

      <div
        v-if="hasWrongCodes"
        class="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3"
      >
        <AlertTriangle class="mt-0.5 size-4 shrink-0 text-rose-500" />
        <p class="text-base text-rose-700">
          {{ t('transactions.wrongCodesWarning') }}
        </p>
      </div>
      </div>

      <div class="lg:col-span-7">
      <SectionCard
        :title="t('transactions.uploadedListTitle')"
        :description="uploadedListDescription"
      >
        <PageLoading
          v-if="challengeStore.isLoadingResult"
          compact
          :label="t('transactions.loadingResult')"
        />

        <div
          v-else-if="!challengeStore.todayResult?.answers.length"
          class="rounded-xl border border-dashed p-8 text-center text-muted-foreground"
        >
          {{ t('transactions.noUploaded') }}
        </div>

        <div v-else class="space-y-3">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div class="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                :class="[
                  'rounded-md px-2.5 py-1 font-medium transition-colors',
                  listFilter === 'all' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                ]"
                @click="listFilter = 'all'"
              >
                {{ t('transactions.filterAll') }} ({{ challengeStore.todayResult!.answers.length }})
              </button>
              <button
                type="button"
                :class="[
                  'rounded-md px-2.5 py-1 font-medium transition-colors',
                  listFilter === 'correct' ? 'bg-background text-emerald-700 shadow-xs' : 'text-muted-foreground hover:text-foreground',
                ]"
                @click="listFilter = 'correct'"
              >
                {{ t('transactions.filterReceived') }} ({{ challengeStore.today.correct }})
              </button>
              <button
                v-if="challengeStore.today.wrong > 0"
                type="button"
                :class="[
                  'rounded-md px-2.5 py-1 font-medium transition-colors',
                  listFilter === 'wrong' ? 'bg-background text-rose-700 shadow-xs' : 'text-muted-foreground hover:text-foreground',
                ]"
                @click="listFilter = 'wrong'"
              >
                {{ t('transactions.filterInvalid') }} ({{ challengeStore.today.wrong }})
              </button>
            </div>

            <div class="relative sm:w-56">
              <Search class="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                v-model="listSearch"
                type="text"
                :placeholder="t('transactions.searchPlaceholder')"
                class="h-8 w-full rounded-lg border bg-background pr-7 pl-8 text-xs outline-none transition-colors focus-visible:border-sky-400 focus-visible:ring-2 focus-visible:ring-sky-400/20"
              >
              <button
                v-if="listSearch"
                type="button"
                class="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                @click="listSearch = ''"
              >
                <X class="size-3.5" />
              </button>
            </div>
          </div>

          <div
            v-if="!filteredAnswers.length"
            class="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground"
          >
            {{ t('transactions.noFilterMatches') }}
          </div>

          <div v-else class="space-y-2">
          <div
            v-for="answer in filteredAnswers"
            :key="`${answer.order}-${answer.inputCode}`"
            :class="[
              'rounded-xl border px-4 py-3 transition-all',
              recentHighlightedCode === answer.inputCode.toUpperCase()
                ? 'ring-2 ring-sky-400/60 bg-sky-50/70'
                : '',
              answer.isCorrect
                ? 'cursor-pointer border-border/60 hover:border-sky-300 hover:bg-sky-50/60'
                : 'border-rose-200 bg-rose-50/50',
            ]"
            @click="answer.isCorrect && navigateToOrder(answer.inputCode, answer.orderPreview?.orderId)"
          >
            <!-- Correct answer or non-editing wrong answer -->
            <div
              v-if="answer.isCorrect && !editingAnswers[answer.order]"
              class="flex gap-3"
            >
              <img
                v-if="answer.orderPreview?.imageUrl"
                :src="answer.orderPreview.imageUrl"
                :alt="answer.orderPreview.productName || answer.inputCode"
                class="size-16 shrink-0 rounded-xl object-cover"
              />
              <div
                v-else
                class="flex size-16 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-lg font-semibold tabular-nums text-sky-700"
              >
                {{ answer.order }}
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline justify-between gap-2">
                  <p class="truncate text-base font-semibold leading-snug sm:text-lg">
                    <span class="mr-1.5 tabular-nums text-sky-700">{{ answer.order }}.</span>{{ answer.orderPreview?.customerName || t('transactions.received') }}
                  </p>
                  <p v-if="answer.orderPreview?.amount != null" class="shrink-0 text-base font-bold tabular-nums sm:text-lg">
                    {{ formatYen(answer.orderPreview.amount) }}
                  </p>
                </div>
                <div class="mt-0.5 flex items-center justify-between gap-2">
                  <div v-if="answer.orderPreview?.productName" class="flex min-w-0 items-center gap-1.5 text-sm sm:text-base">
                    <span class="truncate">{{ answer.orderPreview.productName }}</span>
                    <span
                      v-if="answer.orderPreview.extraItems"
                      class="inline-flex shrink-0 items-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
                    >
                      +{{ answer.orderPreview.extraItems }}
                    </span>
                  </div>
                  <span v-else />
                  <span v-if="answer.orderPreview?.amount != null" class="shrink-0 text-[11px] text-muted-foreground">
                    {{ t('transactions.taxIncluded') }}
                  </span>
                </div>
                <p
                  v-if="answer.orderPreview?.deliveryAddress"
                  class="mt-1 line-clamp-1 text-xs leading-snug text-muted-foreground sm:text-sm"
                >
                  {{ answer.orderPreview.deliveryAddress }}
                </p>
                <div class="mt-1 flex items-center justify-between gap-2">
                  <p class="truncate text-xs text-muted-foreground sm:text-sm">
                    <span v-if="answer.orderPreview?.carrier && !/^rkk csj express$/i.test(answer.orderPreview.carrier)">{{ answer.orderPreview.carrier }} · </span>
                    {{ formatDisplayTime(answer.submittedAt) }}
                  </p>
                  <StatusBadge
                    v-if="answer.orderPreview?.status"
                    class="shrink-0"
                    :status="answer.orderPreview.status"
                  />
                </div>
                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <span class="inline-flex items-center rounded-md border bg-muted/60 px-2 py-0.5 font-mono text-xs font-semibold tracking-widest text-foreground">
                    {{ answer.inputCode }}
                  </span>
                  <span
                    v-if="answer.orderPreview?.orderCode"
                    class="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600"
                  >
                    {{ answer.orderPreview.orderCode }}
                  </span>
                </div>
              </div>
              <Loader2
                v-if="navigatingCode === answer.inputCode"
                class="size-5 shrink-0 animate-spin text-sky-600"
              />
              <ExternalLink v-else class="size-4 shrink-0 text-muted-foreground" />
            </div>

            <div
              v-else-if="!editingAnswers[answer.order]"
              class="flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-base font-semibold text-rose-700">
                  <span class="mr-1.5 tabular-nums text-rose-600">{{ answer.order }}.</span>{{ t('transactions.invalid') }}
                </p>
                <p class="font-mono text-lg font-semibold tracking-widest text-rose-800">
                  {{ answer.inputCode }}
                </p>
                <p class="text-sm text-muted-foreground">
                  {{ formatDisplayTime(answer.submittedAt) }}
                </p>
              </div>
              <button
                class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-base font-medium text-sky-700"
                @click.stop="startEditAnswer(answer.order, answer.inputCode)"
              >
                <Pencil class="size-4" />
                {{ t('transactions.resubmit') }}
              </button>
            </div>

            <!-- Inline edit for wrong answer -->
            <div v-else class="flex items-center gap-2" @click.stop>
              <span class="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-rose-600">
                {{ answer.order }}.
              </span>
              <input
                v-model="editingAnswers[answer.order].code"
                type="text"
                class="min-w-0 flex-1 rounded-lg border-2 border-sky-300 bg-sky-50/60 px-2.5 py-1.5 font-mono text-sm uppercase tracking-widest outline-none transition-colors focus-visible:border-sky-500 focus-visible:ring-2 focus-visible:ring-sky-500/20"
                :disabled="editingAnswers[answer.order].loading"
                @keyup.enter="handleResubmitFromList(answer.order)"
                @keyup.escape="cancelEditAnswer(answer.order)"
              />
              <Button
                size="sm"
                variant="outline"
                class="shrink-0 gap-1 border-sky-300 bg-sky-50 text-xs text-sky-700 hover:bg-sky-100"
                :disabled="!editingAnswers[answer.order].code.trim() || editingAnswers[answer.order].loading"
                @click.stop="handleResubmitFromList(answer.order)"
              >
                <Loader2 v-if="editingAnswers[answer.order].loading" class="size-3.5 animate-spin" />
                <RefreshCw v-else class="size-3.5" />
                <span class="hidden sm:inline">{{ editingAnswers[answer.order].loading ? t('transactions.resubmitting') : t('transactions.resubmit') }}</span>
              </Button>
              <button
                class="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                @click.stop="cancelEditAnswer(answer.order)"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
        </div>
      </SectionCard>
      </div>
    </div>
  </div>

  <Dialog v-model:open="showCompletedDialog">
    <DialogContent class="overflow-hidden border-slate-200 p-0 sm:max-w-md">
      <div class="h-1 w-full bg-[#a3007e]" />

      <div class="px-6 pb-6 pt-7 sm:px-8">
        <DialogHeader class="items-center space-y-0 text-center">
          <img
            :src="logoUrl"
            alt="RKK CSJ"
            class="mx-auto h-16 w-auto max-w-[220px] object-contain sm:h-20 sm:max-w-[260px]"
          />
          <DialogTitle class="mt-6 text-xl font-semibold tracking-tight text-slate-900">
            {{ t('transactions.completedDialogTitle') }}
          </DialogTitle>
          <DialogDescription class="mt-2 text-sm leading-6 text-slate-500">
            {{ t('transactions.completedDialogDescription', { name: authStore.user?.name || '' }) }}
          </DialogDescription>
        </DialogHeader>

        <div
          v-if="challengeStore.today"
          class="mt-6 divide-y divide-slate-100 border-y border-slate-100"
        >
          <div class="flex items-center justify-between py-3.5">
            <span class="text-sm text-slate-500">
              {{ t('transactions.completedDialogSubmitted') }}
            </span>
            <span class="text-base font-semibold tabular-nums text-slate-900">
              {{ challengeStore.today.submitted }}
            </span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-sm text-slate-500">
              {{ t('transactions.completedDialogCorrect') }}
            </span>
            <span class="text-base font-semibold tabular-nums text-slate-900">
              {{ challengeStore.today.correct }}
            </span>
          </div>
          <div class="flex items-center justify-between py-3.5">
            <span class="text-sm text-slate-500">
              {{ t('transactions.completedDialogWrong') }}
            </span>
            <span class="text-base font-semibold tabular-nums text-slate-900">
              {{ challengeStore.today.wrong }}
            </span>
          </div>
        </div>

        <DialogFooter class="mt-6 flex-col gap-2 sm:flex-col">
          <Button class="h-11 w-full bg-[#a3007e] hover:bg-[#8a006a]" @click="showCompletedDialog = false">
            {{ t('transactions.completedDialogStay') }}
          </Button>
          <Button
            variant="ghost"
            class="h-11 w-full text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            as-child
          >
            <RouterLink :to="{ name: 'history' }" @click="showCompletedDialog = false">
              {{ t('transactions.completedDialogHistory') }}
            </RouterLink>
          </Button>
        </DialogFooter>
      </div>
    </DialogContent>
  </Dialog>
</template>
