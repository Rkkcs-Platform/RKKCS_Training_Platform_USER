<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Search, X } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { showRequestFailed } from '@/common'
import OrderListItem from '@/components/shared/OrderListItem.vue'
import PageLoading from '@/components/shared/PageLoading.vue'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useOrdersStore } from '@/stores/orders'
import type { OrderStatus } from '@/types/order'

const { t } = useI18n()
const ordersStore = useOrdersStore()
const search = ref('')
const activeTab = ref<'all' | OrderStatus>('all')

const tabCounts = computed(() => {
  const counts = {
    all: ordersStore.items.length,
    confirmed: 0,
    shipping: 0,
    delivered: 0,
  }
  for (const order of ordersStore.items) {
    if (order.status === 'confirmed') counts.confirmed++
    else if (order.status === 'shipping') counts.shipping++
    else if (order.status === 'delivered') counts.delivered++
  }
  return counts
})

const filteredOrders = computed(() => {
  const keyword = search.value.trim().toLowerCase()

  return ordersStore.items.filter((order) => {
    const matchesTab = activeTab.value === 'all' || order.status === activeTab.value
    const customerName = (
      order.customer.fullName
      || order.customer.customerCode
      || ''
    ).toLowerCase()

    const matchesSearch =
      !keyword
      || order.orderCode.toLowerCase().includes(keyword)
      || order.transactionCode.toLowerCase().includes(keyword)
      || customerName.includes(keyword)

    return matchesTab && matchesSearch
  })
})

onMounted(async () => {
  try {
    await ordersStore.loadOrders()
  } catch {
    showRequestFailed(t('orders.loadFailed'))
  }
})
</script>

<template>
  <div class="space-y-5">
    <div class="relative">
      <Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        v-model="search"
        :placeholder="t('orders.searchPlaceholder')"
        class="h-11 pl-10 pr-10"
      />
      <button
        v-if="search"
        type="button"
        class="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        @click="search = ''"
      >
        <X class="size-4" />
      </button>
    </div>

    <Tabs v-model="activeTab" class="space-y-4">
      <TabsList class="grid w-full grid-cols-4">
        <TabsTrigger value="all">{{ t('orders.tabAll') }} ({{ tabCounts.all }})</TabsTrigger>
        <TabsTrigger value="confirmed">{{ t('orders.tabConfirmed') }} ({{ tabCounts.confirmed }})</TabsTrigger>
        <TabsTrigger value="shipping">{{ t('orders.tabShipping') }} ({{ tabCounts.shipping }})</TabsTrigger>
        <TabsTrigger value="delivered">{{ t('orders.tabDelivered') }} ({{ tabCounts.delivered }})</TabsTrigger>
      </TabsList>
    </Tabs>

    <PageLoading
      v-if="ordersStore.isLoadingList"
      :label="t('orders.loadingOrders')"
    />

    <template v-else>
      <div class="space-y-4">
        <OrderListItem
          v-for="order in filteredOrders"
          :key="order.id"
          :order="order"
        />
      </div>

      <p
        v-if="!filteredOrders.length"
        class="rounded-xl border border-dashed p-8 text-center text-muted-foreground"
      >
        {{ t('orders.noOrders') }}
      </p>
    </template>
  </div>
</template>
