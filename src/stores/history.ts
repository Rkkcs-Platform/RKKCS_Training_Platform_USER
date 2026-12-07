import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  fetchSubmissionByDate,
  fetchSubmissionHistory,
} from '@/services/submission.service'
import type { ChallengeBatchType } from '@/types/challenge'
import type {
  SubmissionDetail,
  SubmissionHistoryItem,
} from '@/types/submission'

export const useHistoryStore = defineStore('history', () => {
  const items = ref<SubmissionHistoryItem[]>([])
  const selectedDate = ref<string | null>(null)
  const selectedBatchType = ref<ChallengeBatchType>('daily')
  const detail = ref<SubmissionDetail | null>(null)
  const isLoadingList = ref(false)
  const isLoadingDetail = ref(false)

  async function loadHistory() {
    isLoadingList.value = true
    try {
      const data = await fetchSubmissionHistory()
      items.value = data.items ?? []
    } finally {
      isLoadingList.value = false
    }
  }

  async function selectDate(
    date: string,
    batchType: ChallengeBatchType = 'daily',
  ) {
    selectedDate.value = date
    selectedBatchType.value = batchType
    isLoadingDetail.value = true

    try {
      detail.value = await fetchSubmissionByDate(date, batchType)
    } finally {
      isLoadingDetail.value = false
    }
  }

  function clearSelection() {
    selectedDate.value = null
    selectedBatchType.value = 'daily'
    detail.value = null
  }

  return {
    items,
    selectedDate,
    selectedBatchType,
    detail,
    isLoadingList,
    isLoadingDetail,
    loadHistory,
    selectDate,
    clearSelection,
  }
})
