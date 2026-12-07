import type { ChallengeBatchType } from '@/types/challenge'
import type {
  SubmissionDetail,
  SubmissionHistoryResponse,
} from '@/types/submission'
import { api } from './api'

export async function fetchSubmissionHistory(page = 1, limit = 30) {
  const { data } = await api.get<SubmissionHistoryResponse>(
    '/batches/history',
    { params: { page, limit } },
  )
  return data
}

export async function fetchSubmissionByDate(
  date: string,
  batchType: ChallengeBatchType = 'daily',
) {
  const { data } = await api.get<SubmissionDetail>(
    `/batches/history/${date}`,
    { params: { batchType } },
  )
  return data
}
