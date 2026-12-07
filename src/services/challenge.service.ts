import type {
  ChallengeBatchType,
  SubmitCodeResponse,
  TodayChallenge,
} from '@/types/challenge'
import type { SubmissionDetail } from '@/types/submission'
import type { UserStatistics } from '@/types/statistics'
import { api } from './api'

export async function fetchTodayChallenge(
  batchType: ChallengeBatchType = 'daily',
) {
  const { data } = await api.get<TodayChallenge>('/batches/today', {
    params: { batchType },
  })
  return data
}

export async function fetchTodayResult(
  batchType: ChallengeBatchType = 'daily',
) {
  const { data } = await api.get<SubmissionDetail>('/batches/today/result', {
    params: { batchType },
  })
  return data
}

export async function fetchUserStatistics() {
  const { data } = await api.get<UserStatistics>('/user/statistics')
  return data
}

export async function submitCodeRequest(
  code: string,
  batchType: ChallengeBatchType = 'daily',
) {
  const { data } = await api.post<SubmitCodeResponse>(
    '/batches/upload-code',
    { code, batchType },
  )
  return data
}

export async function resubmitCodeRequest(
  order: number,
  code: string,
  batchType: ChallengeBatchType = 'daily',
) {
  const { data } = await api.patch<SubmitCodeResponse>(
    '/batches/resubmit-code',
    { order, code, batchType },
  )
  return data
}
