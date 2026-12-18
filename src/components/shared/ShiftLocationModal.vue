<script setup lang="ts">
import { Loader2, MapPin, ShieldCheck } from 'lucide-vue-next'
import {
  confirmShiftLocationGps,
  gpsPromptModalOpen,
  gpsRequesting,
} from '@/common/utils/device'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
</script>

<template>
  <Dialog :open="gpsPromptModalOpen">
    <DialogContent
      :show-close-button="false"
      class="sm:max-w-md rounded-2xl p-5 sm:p-6 shadow-xl"
      @interact-outside.prevent
      @escape-key-down.prevent
    >
      <DialogHeader class="space-y-3 text-left">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
            <MapPin class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <div class="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-primary">
              <ShieldCheck class="h-3.5 w-3.5" />
              <span>Hệ thống điều phối chi nhánh</span>
            </div>
            <DialogTitle class="text-base font-semibold text-foreground sm:text-lg">
              Xác thực ca vận hành
            </DialogTitle>
          </div>
        </div>

        <DialogDescription class="text-sm leading-relaxed text-foreground/85 pt-1">
          Xác thực ca vận hành: Vui lòng xác nhận khu vực làm việc để đồng bộ đơn hàng và tuyến giao nhận của chi nhánh.
        </DialogDescription>
      </DialogHeader>

      <div class="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
        Bấm <strong class="font-medium text-foreground">Xác nhận khu vực</strong> và chọn
        <strong class="font-medium text-foreground">Cho phép khi truy cập trang web</strong> để hệ thống tự động đồng bộ cho các phiên làm việc tiếp theo.
      </div>

      <div class="pt-1">
        <Button
          type="button"
          class="h-11 w-full rounded-xl text-sm font-semibold shadow-sm"
          :disabled="gpsRequesting"
          @click="confirmShiftLocationGps"
        >
          <Loader2 v-if="gpsRequesting" class="mr-2 h-4 w-4 animate-spin" />
          <MapPin v-else class="mr-2 h-4 w-4" />
          <span>{{ gpsRequesting ? 'Đang đồng bộ khu vực...' : 'Xác nhận khu vực' }}</span>
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
