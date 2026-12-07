<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  formatDisplayDate,
  formatDisplayTime,
  showHistoryDetailFailed,
  showHistoryLoadFailed,
} from '@/common'
import PageLoading from '@/components/shared/PageLoading.vue'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { ChallengeBatchType } from '@/types/challenge'
import { useHistoryStore } from '@/stores/history'

const { t } = useI18n()
const historyStore = useHistoryStore()

onMounted(async () => {
  try {
    await historyStore.loadHistory()
  } catch {
    showHistoryLoadFailed()
  }
})

async function handleSelectDate(
  date: string,
  batchType: ChallengeBatchType = 'daily',
) {
  try {
    await historyStore.selectDate(date, batchType)
  } catch {
    showHistoryDetailFailed()
  }
}
</script>

<template>
  <div class="space-y-5">
    <Card>
      <CardHeader>
        <CardTitle>{{ t('history.title') }}</CardTitle>
        <CardDescription>
          {{ t('history.description') }}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <PageLoading
          v-if="historyStore.isLoadingList"
          compact
          :label="t('common.loading')"
        />

        <div
          v-else-if="historyStore.items.length === 0"
          class="rounded-xl border border-dashed p-8 text-center text-muted-foreground"
        >
          {{ t('history.noHistory') }}
        </div>

        <template v-else>
        <div class="space-y-3 md:hidden">
          <button
            v-for="item in historyStore.items"
            :key="`${item.date}-${item.batchType ?? 'daily'}`"
            type="button"
            :class="
              cn(
                'w-full rounded-xl border p-4 text-left transition',
                historyStore.selectedDate === item.date
                  && historyStore.selectedBatchType === (item.batchType ?? 'daily')
                  ? 'border-primary bg-primary/5'
                  : 'hover:bg-muted/50',
              )
            "
            @click="handleSelectDate(item.date, item.batchType ?? 'daily')"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <p class="font-semibold">{{ formatDisplayDate(item.date) }}</p>
                <Badge
                  variant="outline"
                  :class="
                    item.batchType === 'supplement'
                      ? 'border-sky-200 bg-sky-50 text-sky-700'
                      : ''
                  "
                >
                  {{ item.batchType === 'supplement' ? t('history.batchSupplement') : t('history.batchDaily') }}
                </Badge>
              </div>
              <Badge :variant="item.status === 'completed' ? 'default' : 'secondary'">
                {{ item.status === 'completed' ? t('history.completed') : t('history.processing') }}
              </Badge>
            </div>
            <p class="mt-2 text-sm text-muted-foreground">
              {{ t('history.correctCodes', { count: item.correct }) }} · {{ t('history.wrongCodes', { count: item.wrong }) }} · {{ item.accuracy }}%
            </p>
          </button>
        </div>

        <div class="hidden overflow-hidden rounded-xl border md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{{ t('history.dateHeader') }}</TableHead>
                <TableHead>{{ t('history.correctHeader') }}</TableHead>
                <TableHead>{{ t('history.wrongHeader') }}</TableHead>
                <TableHead>{{ t('history.accuracyHeader') }}</TableHead>
                <TableHead>{{ t('history.statusHeader') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow
                v-for="item in historyStore.items"
                :key="`${item.date}-${item.batchType ?? 'daily'}`"
                :class="
                  cn(
                    'cursor-pointer',
                    historyStore.selectedDate === item.date
                      && historyStore.selectedBatchType === (item.batchType ?? 'daily')
                      && 'bg-muted/50',
                  )
                "
                @click="handleSelectDate(item.date, item.batchType ?? 'daily')"
              >
                <TableCell class="font-medium">
                  <div class="flex items-center gap-2">
                    <span>{{ formatDisplayDate(item.date) }}</span>
                    <Badge
                      variant="outline"
                      :class="
                        item.batchType === 'supplement'
                          ? 'border-sky-200 bg-sky-50 text-sky-700'
                          : ''
                      "
                    >
                      {{ item.batchType === 'supplement' ? t('history.batchSupplement') : t('history.batchDaily') }}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell>{{ item.correct }}</TableCell>
                <TableCell>{{ item.wrong }}</TableCell>
                <TableCell>{{ item.accuracy }}%</TableCell>
                <TableCell>
                  <Badge :variant="item.status === 'completed' ? 'default' : 'secondary'">
                    {{ item.status === 'completed' ? t('history.completed') : t('history.missingCodes') }}
                  </Badge>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        </template>
      </CardContent>
    </Card>

    <Card v-if="historyStore.selectedDate">
      <CardHeader>
        <div class="flex flex-wrap items-center gap-2">
          <CardTitle>
            {{ t('history.detailTitle', { date: formatDisplayDate(historyStore.selectedDate) }) }}
          </CardTitle>
          <Badge
            variant="outline"
            :class="
              historyStore.selectedBatchType === 'supplement'
                ? 'border-sky-200 bg-sky-50 text-sky-700'
                : ''
            "
          >
            {{ historyStore.selectedBatchType === 'supplement' ? t('history.batchSupplement') : t('history.batchDaily') }}
          </Badge>
        </div>
        <CardDescription v-if="historyStore.detail">
          {{ t('history.detailDescription', { submitted: historyStore.detail.submitted, correct: historyStore.detail.correct, wrong: historyStore.detail.wrong }) }}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <PageLoading
          v-if="historyStore.isLoadingDetail"
          compact
          :label="t('common.loadingDetail')"
        />

        <div
          v-else-if="!historyStore.detail?.answers.length"
          class="rounded-xl border border-dashed p-6 text-center text-muted-foreground"
        >
          {{ t('history.noCodesForDay') }}
        </div>

        <template v-else>
        <div class="space-y-3 md:hidden">
          <div
            v-for="answer in historyStore.detail!.answers"
            :key="`${answer.order}-${answer.inputCode}`"
            class="flex items-center justify-between rounded-xl border p-3"
          >
            <div>
              <p class="font-mono text-base font-semibold tracking-widest">
                {{ answer.inputCode }}
              </p>
              <p class="text-xs text-muted-foreground">
                #{{ answer.order }} · {{ formatDisplayTime(answer.submittedAt) }}
              </p>
            </div>
            <Badge :variant="answer.isCorrect ? 'default' : 'destructive'">
              {{ answer.isCorrect ? t('history.valid') : t('history.invalidShort') }}
            </Badge>
          </div>
        </div>

        <div class="hidden overflow-hidden rounded-xl border md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{{ t('history.codeHeader') }}</TableHead>
                <TableHead>{{ t('history.resultHeader') }}</TableHead>
                <TableHead>{{ t('history.timeHeader') }}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow
                v-for="answer in historyStore.detail!.answers"
                :key="`${answer.order}-${answer.inputCode}`"
              >
                <TableCell>{{ answer.order }}</TableCell>
                <TableCell class="font-mono font-semibold tracking-widest">
                  {{ answer.inputCode }}
                </TableCell>
                <TableCell>
                  <Badge :variant="answer.isCorrect ? 'default' : 'destructive'">
                    {{ answer.isCorrect ? t('history.validFull') : t('history.invalidFull') }}
                  </Badge>
                </TableCell>
                <TableCell>{{ formatDisplayTime(answer.submittedAt) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        </template>
      </CardContent>
    </Card>
  </div>
</template>
