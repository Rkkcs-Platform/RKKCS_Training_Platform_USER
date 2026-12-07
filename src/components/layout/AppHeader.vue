<script setup lang="ts">
import { Bell, Menu, Search } from 'lucide-vue-next'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getRouteTitle } from '@/common/constants/navigation'
import { useFormatCurrency } from '@/common/utils/format'
import LanguageSwitcher from '@/components/shared/LanguageSwitcher.vue'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useOrdersStore } from '@/stores/orders'

const props = defineProps<{
  showMenuButton?: boolean
}>()

const emit = defineEmits<{
  openSidebar: []
}>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const ordersStore = useOrdersStore()
const formatCurrency = useFormatCurrency()

const searchOpen = ref(false)
const searchQuery = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)

const title = computed(() => {
  const routeName = String(route.name ?? 'dashboard')
  return getRouteTitle(routeName)
})

const quickResults = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = ordersStore.items
  if (!q) return list.slice(0, 8)
  return list
    .filter((order) => {
      const customer = (order.customer.fullName || order.customer.customerCode || '').toLowerCase()
      return (
        order.orderCode.toLowerCase().includes(q)
        || order.transactionCode.toLowerCase().includes(q)
        || customer.includes(q)
      )
    })
    .slice(0, 8)
})

async function openQuickSearch() {
  searchOpen.value = true
  if (!ordersStore.items.length && !ordersStore.isLoadingList) {
    void ordersStore.loadOrders().catch(() => undefined)
  }
  await nextTick()
  searchInputRef.value?.focus()
}

function selectOrder(id: string) {
  searchOpen.value = false
  searchQuery.value = ''
  void router.push({ name: 'order-detail', params: { id } })
}

function handleEnterSearch() {
  const first = quickResults.value[0]
  if (first) selectOrder(first.id)
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (searchOpen.value) {
      searchOpen.value = false
    } else {
      void openQuickSearch()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
})
</script>

<template>
  <header class="z-30 shrink-0 border-b bg-background/95 backdrop-blur">
    <div class="flex h-14 items-center gap-3 px-4 lg:px-6">
      <Button
        v-if="showMenuButton"
        variant="ghost"
        size="icon"
        class="lg:hidden"
        @click="emit('openSidebar')"
      >
        <Menu class="size-5" />
      </Button>

      <div class="min-w-0 flex-1">
        <p class="truncate text-base font-semibold">{{ title }}</p>
      </div>

      <Button
        variant="outline"
        size="sm"
        class="hidden h-9 gap-2 text-xs text-muted-foreground sm:inline-flex"
        @click="openQuickSearch"
      >
        <Search class="size-3.5" />
        <span>{{ t('orders.quickSearch') }}</span>
        <kbd class="rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px]">Ctrl+K</kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        class="sm:hidden"
        :aria-label="t('orders.quickSearch')"
        @click="openQuickSearch"
      >
        <Search class="size-5" />
      </Button>

      <LanguageSwitcher />

      <Button variant="ghost" size="icon" class="relative">
        <Bell class="size-5" />
        <span class="absolute right-2 top-2 size-2 rounded-full bg-primary" />
      </Button>
    </div>
  </header>

  <Dialog v-model:open="searchOpen">
    <DialogContent class="gap-3 p-4 sm:max-w-lg">
      <DialogHeader class="sr-only">
        <DialogTitle>{{ t('orders.quickSearch') }}</DialogTitle>
      </DialogHeader>

      <div class="relative">
        <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref="searchInputRef"
          v-model="searchQuery"
          type="text"
          :placeholder="t('orders.quickSearchPlaceholder')"
          class="h-11 w-full rounded-xl border bg-muted/30 pr-3 pl-9 text-sm outline-none transition-colors focus-visible:border-sky-400 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-sky-400/20"
          @keydown.enter.prevent="handleEnterSearch"
        >
      </div>

      <div class="max-h-72 space-y-1.5 overflow-y-auto">
        <p
          v-if="!quickResults.length"
          class="py-6 text-center text-sm text-muted-foreground"
        >
          {{ t('orders.noSearchResults') }}
        </p>
        <button
          v-for="order in quickResults"
          :key="order.id"
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-sky-200 hover:bg-sky-50/50"
          @click="selectOrder(order.id)"
        >
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold">
              {{ order.customer.fullName || order.customer.customerCode || order.orderCode }}
            </p>
            <p class="font-mono text-xs text-muted-foreground">
              {{ order.orderCode }} · {{ order.transactionCode }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <span class="text-sm font-semibold tabular-nums">
              {{ formatCurrency(order.amount) }}
            </span>
            <StatusBadge :status="order.status" />
          </div>
        </button>
      </div>
    </DialogContent>
  </Dialog>
</template>
