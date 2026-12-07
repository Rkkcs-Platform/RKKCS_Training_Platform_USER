import type { OrderStatus } from '@/types/order'
import type { ChallengeBatchType } from '@/types/challenge'

export type SubmissionStatus = 'in_progress' | 'completed'

export interface SubmissionHistoryItem {
  date: string
  batchType?: ChallengeBatchType
  correct: number
  wrong: number
  accuracy: number
  status: SubmissionStatus
  completedAt?: string
}

export interface SubmissionOrderPreview {
  orderId?: string
  orderCode?: string
  status?: OrderStatus
  customerName?: string
  productName?: string
  brand?: string
  imageUrl?: string
  extraItems: number
  amount?: number
  carrier?: string
  deliveryAddress?: string
}

export interface SubmissionAnswer {
  order: number
  inputCode: string
  isCorrect: boolean
  submittedAt: string
  orderPreview?: SubmissionOrderPreview
}

export interface SubmissionDetail {
  date: string
  batchType?: ChallengeBatchType
  totalCodes: number
  submitted: number
  correct: number
  wrong: number
  accuracy: number
  status: SubmissionStatus
  startedAt?: string
  completedAt?: string
  answers: SubmissionAnswer[]
}

export interface SubmissionHistoryResponse {
  items: SubmissionHistoryItem[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
