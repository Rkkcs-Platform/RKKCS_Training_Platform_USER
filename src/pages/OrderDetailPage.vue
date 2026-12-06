<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Check, Printer } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getErrorMessage, showRequestFailed, showSuccess } from '@/common'
import { useCleanText, useFormatCurrency } from '@/common/utils/format'
import PageLoading from '@/components/shared/PageLoading.vue'
import SectionCard from '@/components/shared/SectionCard.vue'
import ShipmentTracking from '@/components/shared/ShipmentTracking.vue'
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
import { Input } from '@/components/ui/input'
import {
  fetchMapCities,
  fetchProducts,
  updateOrder,
} from '@/services/order.service'
import { useOrdersStore } from '@/stores/orders'
import type {
  MapCity,
  OrderStatus,
  ProductListItem,
  ShipmentStatus,
} from '@/types/order'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const ordersStore = useOrdersStore()
const isSaving = ref(false)
const showPackingSlip = ref(false)
const packedItems = ref<Record<string, boolean>>({})
const products = ref<ProductListItem[]>([])
const cities = ref<MapCity[]>([])

function translateProductName(name: string) {
  if (/^Sản phẩm mặc định$/i.test(name)) return t('orders.defaultProduct')
  return name
}

function extractVariantLabel(sku?: string) {
  if (!sku) return ''
  const parts = sku.split('-').filter(Boolean)
  if (parts.length <= 2) return ''
  return parts.slice(2).join(' · ')
}

function togglePackedItem(itemId: string) {
  packedItems.value = {
    ...packedItems.value,
    [itemId]: !packedItems.value[itemId],
  }
}

const packedCount = computed(() => {
  const items = ordersStore.detail?.items ?? []
  return items.filter((item) => packedItems.value[item.id]).length
})

const includedTaxAmount = computed(() => {
  const amount = ordersStore.detail?.amount ?? 0
  return Math.floor(amount / 11)
})

function printPackingSlip() {
  window.print()
}

const form = reactive({
  status: 'confirmed' as OrderStatus,
  fullName: '',
  phone: '',
  email: '',
  shipmentStatus: 'pending' as ShipmentStatus,
  carrier: '',
  currentLocation: '',
  deliveryAddress: '',
  note: '',
  currentCityId: '',
  destCityId: '',
  productId: '',
  quantity: 1,
})

const orderStatuses: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipping',
  'delivered',
  'cancelled',
]

const shipmentStatuses: ShipmentStatus[] = [
  'pending',
  'in_transit',
  'delivered',
]

const formatCurrency = useFormatCurrency()
const cleanText = useCleanText()

function syncFormFromDetail() {
  const detail = ordersStore.detail
  if (!detail) return

  form.status = detail.status
  const rawName = detail.customer.fullName?.trim() || ''
  form.fullName =
    !rawName || /^chưa cập nhật$/i.test(rawName) || /^customer\s+/i.test(rawName)
      ? ''
      : rawName
  form.phone = detail.customer.phone || ''
  form.email = detail.customer.email || ''
  form.shipmentStatus = detail.shipment?.status || 'pending'
  form.carrier = detail.shipment?.carrier || ''
  form.currentLocation = cleanText(detail.shipment?.currentLocation || '')
  form.deliveryAddress = cleanText(detail.shipment?.deliveryAddress || '')
  form.note = ''
  form.currentCityId =
    detail.shipment?.map?.currentCityId
    || detail.shipment?.map?.current?.cityId
    || ''
  form.destCityId =
    detail.shipment?.map?.destCityId
    || detail.shipment?.map?.destination?.cityId
    || ''
  form.productId = detail.items?.[0]?.productId || ''
  form.quantity = detail.items?.[0]?.quantity || 1
}

async function loadDetail(id: string) {
  try {
    packedItems.value = {}
    await ordersStore.loadOrderDetail(id)
    syncFormFromDetail()
  } catch {
    ordersStore.clearDetail()
    showRequestFailed(t('orders.loadDetailFailed'))
  }
}

async function loadProducts() {
  try {
    const data = await fetchProducts({ page: 1, limit: 100 })
    products.value = data.items ?? []
    if (!form.productId && products.value[0]) {
      form.productId = products.value[0].id
    }
  } catch {
    // products optional for viewing; save items needs them
  }
}

async function loadCities() {
  try {
    const data = await fetchMapCities()
    cities.value = data.items ?? []
  } catch {
    cities.value = []
  }
}

async function handleSave() {
  const id = String(route.params.id)
  isSaving.value = true
  try {
    const updated = await updateOrder(id, {
      status: form.status,
      customer: {
        fullName: form.fullName,
        phone: form.phone,
        email: form.email,
      },
      shipment: {
        status: form.shipmentStatus,
        carrier: form.carrier,
        currentLocation: form.currentLocation,
        deliveryAddress: form.deliveryAddress,
        note: form.note || undefined,
        currentCityId: form.currentCityId || undefined,
        destCityId: form.destCityId || undefined,
      },
      items: form.productId
        ? [{ productId: form.productId, quantity: form.quantity }]
        : undefined,
    })
    ordersStore.detail = updated
    syncFormFromDetail()
    showSuccess(t('orders.orderUpdated'))
  } catch (error) {
    showRequestFailed(getErrorMessage(error) || t('orders.orderUpdateFailed'))
  } finally {
    isSaving.value = false
  }
}

onMounted(() => {
  void loadDetail(String(route.params.id))
  void loadProducts()
  void loadCities()
})

watch(
  () => route.params.id,
  (id) => {
    if (id) void loadDetail(String(id))
  },
)
</script>

<template>
  <PageLoading
    v-if="ordersStore.isLoadingDetail"
    :label="t('orders.loadingDetail')"
  />

  <div v-else-if="ordersStore.detail" class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-bold">{{ ordersStore.detail.orderCode }}</h2>
        <p class="text-sm text-muted-foreground">
          {{ t('orders.transactionCode') }}: {{ ordersStore.detail.transactionCode }}
        </p>
        <p
          v-if="ordersStore.detail.shipment"
          class="text-sm text-muted-foreground"
        >
          {{ t('orders.shipmentCode') }}: {{ ordersStore.detail.shipment.shipmentCode }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          class="gap-1.5"
          @click="showPackingSlip = true"
        >
          <Printer class="size-4" />
          <span>{{ t('orders.printSlip') }}</span>
        </Button>
        <StatusBadge :status="ordersStore.detail.status" />
      </div>
    </div>

    <SectionCard :title="t('orders.productsTitle')">
      <div
        v-if="!ordersStore.detail.items?.length"
        class="text-sm text-muted-foreground"
      >
        {{ t('orders.noProducts') }}
      </div>
      <template v-else>
        <div class="mb-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {{ t('orders.packedCount', { checked: packedCount, total: ordersStore.detail.items.length }) }}
          </span>
        </div>
        <div class="space-y-2">
          <div
            v-for="item in ordersStore.detail.items"
            :key="item.id"
            :class="[
              'flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors',
              packedItems[item.id]
                ? 'border-emerald-200 bg-emerald-50/40'
                : 'hover:bg-muted/30',
            ]"
            @click="togglePackedItem(item.id)"
          >
            <div class="flex min-w-0 items-center gap-3">
              <button
                type="button"
                :class="[
                  'flex size-5 shrink-0 items-center justify-center rounded border transition-colors',
                  packedItems[item.id]
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-muted-foreground/40 bg-background',
                ]"
                @click.stop="togglePackedItem(item.id)"
              >
                <Check v-if="packedItems[item.id]" class="size-3.5" />
              </button>
              <img
                v-if="item.imageUrl"
                :src="item.imageUrl"
                :alt="item.productName"
                class="size-12 shrink-0 rounded-lg object-cover"
              />
              <div class="min-w-0">
                <p v-if="item.brand" class="text-xs font-medium text-muted-foreground">
                  {{ item.brand }}
                </p>
                <p class="font-semibold">{{ translateProductName(item.productName) }}</p>
                <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span class="font-mono">{{ item.sku || item.productCode }}</span>
                  <span
                    v-if="extractVariantLabel(item.sku)"
                    class="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground"
                  >
                    {{ extractVariantLabel(item.sku) }}
                  </span>
                </div>
              </div>
            </div>
            <div class="shrink-0 text-right">
              <p class="font-semibold tabular-nums">
                {{ formatCurrency(item.lineTotal) }}
              </p>
              <p class="text-[11px] tabular-nums text-muted-foreground">
                {{ formatCurrency(item.unitPrice) }} × {{ item.quantity }}
              </p>
            </div>
          </div>
        </div>

        <div class="mt-4 space-y-1.5 border-t pt-3 text-sm">
          <div class="flex items-center justify-between text-muted-foreground">
            <span>{{ t('orders.subtotal') }}</span>
            <span class="tabular-nums">{{ formatCurrency(ordersStore.detail.amount) }}</span>
          </div>
          <div class="flex items-center justify-between text-muted-foreground">
            <span>{{ t('orders.shippingFee') }}</span>
            <span class="font-medium text-emerald-700">{{ t('orders.freeShipping') }}</span>
          </div>
          <div v-if="ordersStore.detail.payment" class="flex items-center justify-between text-muted-foreground">
            <span>{{ t('orders.paymentMethod') }}</span>
            <div class="flex items-center gap-2">
              <span class="font-medium text-foreground">{{ ordersStore.detail.payment.method || '—' }}</span>
              <StatusBadge :status="ordersStore.detail.payment.status" />
            </div>
          </div>
          <div class="flex items-center justify-between border-t pt-2 text-base font-semibold">
            <span>{{ t('orders.total') }}</span>
            <span class="tabular-nums">{{ formatCurrency(ordersStore.detail.amount) }}</span>
          </div>
          <p class="text-right text-xs text-muted-foreground">
            {{ t('orders.consumptionTax') }}: {{ formatCurrency(includedTaxAmount) }}
          </p>
        </div>
      </template>
    </SectionCard>

    <Dialog v-model:open="showPackingSlip">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ t('orders.packingSlipTitle') }}</DialogTitle>
          <DialogDescription>
            {{ ordersStore.detail.orderCode }} · {{ ordersStore.detail.transactionCode }}
          </DialogDescription>
        </DialogHeader>

        <div class="space-y-4 rounded-xl border bg-muted/20 p-4 text-sm">
          <div class="flex items-start justify-between gap-2 border-b pb-3">
            <div>
              <p class="text-xs text-muted-foreground">{{ t('orders.recipient') }}</p>
              <p class="font-semibold">{{ ordersStore.detail.customer.fullName || '—' }}</p>
              <p v-if="ordersStore.detail.customer.phone" class="text-xs text-muted-foreground">
                {{ ordersStore.detail.customer.phone }}
              </p>
              <p v-if="ordersStore.detail.shipment?.deliveryAddress" class="mt-1 text-xs text-muted-foreground">
                {{ cleanText(ordersStore.detail.shipment.deliveryAddress) }}
              </p>
            </div>
            <div class="text-right font-mono text-xs">
              <p class="font-semibold">{{ ordersStore.detail.orderCode }}</p>
              <p class="text-muted-foreground">{{ ordersStore.detail.transactionCode }}</p>
              <p v-if="ordersStore.detail.shipment" class="text-muted-foreground">
                {{ ordersStore.detail.shipment.shipmentCode }}
              </p>
            </div>
          </div>

          <div class="space-y-2">
            <div
              v-for="item in ordersStore.detail.items"
              :key="`slip-${item.id}`"
              class="flex items-center justify-between gap-2 text-xs"
            >
              <div class="min-w-0">
                <p class="font-medium">{{ translateProductName(item.productName) }}</p>
                <p class="font-mono text-[11px] text-muted-foreground">
                  {{ item.sku || item.productCode }} · {{ formatCurrency(item.unitPrice) }} × {{ item.quantity }}
                </p>
              </div>
              <span class="shrink-0 font-semibold tabular-nums">
                {{ formatCurrency(item.lineTotal) }}
              </span>
            </div>
          </div>

          <div class="border-t pt-2 text-xs">
            <div v-if="ordersStore.detail.payment" class="mb-1 flex items-center justify-between text-muted-foreground">
              <span>{{ t('orders.paymentMethod') }}</span>
              <span>{{ ordersStore.detail.payment.method || '—' }}</span>
            </div>
            <div class="flex items-center justify-between font-semibold text-sm">
              <span>{{ t('orders.total') }}</span>
              <span class="tabular-nums">{{ formatCurrency(ordersStore.detail.amount) }}</span>
            </div>
            <p class="text-right text-[11px] text-muted-foreground">
              {{ t('orders.consumptionTax') }}: {{ formatCurrency(includedTaxAmount) }}
            </p>
          </div>
        </div>

        <DialogFooter class="gap-2 sm:justify-end">
          <Button variant="outline" @click="showPackingSlip = false">
            {{ t('orders.close') }}
          </Button>
          <Button class="gap-1.5" @click="printPackingSlip">
            <Printer class="size-4" />
            <span>{{ t('orders.printNow') }}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <SectionCard
      v-if="ordersStore.detail.shipment"
      :title="t('orders.trackingTitle')"
    >
      <ShipmentTracking
        :status="ordersStore.detail.shipment.status"
        :timeline="ordersStore.detail.shipment.timeline"
        :events="ordersStore.detail.shipment.events"
        :current-location="cleanText(ordersStore.detail.shipment.currentLocation)"
        :map="ordersStore.detail.shipment.map"
        map-height-class="h-56 sm:h-72"
      />
      <Button
        class="mt-4 w-full sm:w-auto"
        variant="outline"
        @click="
          router.push({
            name: 'shipment-detail',
            params: { id: ordersStore.detail!.shipment!.id },
          })
        "
      >
        {{ t('orders.viewFullTracking') }}
      </Button>
    </SectionCard>

    <SectionCard :title="t('orders.updateOrderTitle')">
      <p class="mb-4 text-sm text-muted-foreground">
        {{ t('orders.transactionCode') }} / {{ t('orders.shipmentCode') }}
        — <strong>{{ t('orders.updateOrderDescriptionCustomer') }}</strong>
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.orderStatusLabel') }}</label>
          <select
            v-model="form.status"
            class="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option v-for="status in orderStatuses" :key="status" :value="status">
              {{ status }}
            </option>
          </select>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.customerNameLabel') }}</label>
          <Input
            v-model="form.fullName"
            class="h-11"
            :placeholder="t('orders.customerNamePlaceholder')"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.customerPhoneLabel') }}</label>
          <Input
            v-model="form.phone"
            class="h-11"
            :placeholder="t('orders.customerPhonePlaceholder')"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.customerEmailLabel') }}</label>
          <Input
            v-model="form.email"
            class="h-11"
            :placeholder="t('orders.customerEmailPlaceholder')"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.shipmentStatusLabel') }}</label>
          <select
            v-model="form.shipmentStatus"
            class="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option
              v-for="status in shipmentStatuses"
              :key="status"
              :value="status"
            >
              {{ status }}
            </option>
          </select>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.currentCityLabel') }}</label>
          <select
            v-model="form.currentCityId"
            class="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option disabled value="">{{ t('orders.selectCity') }}</option>
            <option
              v-for="city in cities"
              :key="city.id"
              :value="city.id"
            >
              {{ city.name }}
            </option>
          </select>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.destCityLabel') }}</label>
          <select
            v-model="form.destCityId"
            class="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option disabled value="">{{ t('orders.selectCity') }}</option>
            <option
              v-for="city in cities"
              :key="`dest-${city.id}`"
              :value="city.id"
            >
              {{ city.name }}
            </option>
          </select>
        </div>

        <div class="space-y-2 sm:col-span-2">
          <label class="text-sm font-medium">
            {{ t('orders.currentLocationLabel') }}
          </label>
          <Input
            v-model="form.currentLocation"
            class="h-11"
            :placeholder="t('orders.currentLocationPlaceholder')"
          />
          <p class="text-xs text-muted-foreground">
            {{ t('orders.currentLocationHint') }}
          </p>
        </div>

        <div class="space-y-2 sm:col-span-2">
          <label class="text-sm font-medium">
            {{ t('orders.deliveryAddressLabel') }}
          </label>
          <Input
            v-model="form.deliveryAddress"
            class="h-11"
            :placeholder="t('orders.deliveryAddressPlaceholder')"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.carrierLabel') }}</label>
          <Input v-model="form.carrier" class="h-11" />
        </div>

        <div class="space-y-2 sm:col-span-2">
          <label class="text-sm font-medium">{{ t('orders.trackingNoteLabel') }}</label>
          <Input
            v-model="form.note"
            class="h-11"
            :placeholder="t('orders.trackingNotePlaceholder')"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.productLabel') }}</label>
          <select
            v-model="form.productId"
            class="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option disabled value="">{{ t('orders.selectProduct') }}</option>
            <option
              v-for="product in products"
              :key="product.id"
              :value="product.id"
            >
              {{ product.brand ? `${product.brand} · ` : '' }}{{ translateProductName(product.name) }}
              ({{ formatCurrency(product.price) }})
            </option>
          </select>
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium">{{ t('orders.quantityLabel') }}</label>
          <Input
            v-model.number="form.quantity"
            type="number"
            min="1"
            class="h-11"
          />
        </div>
      </div>

      <div class="mt-4 flex flex-wrap gap-2">
        <Button :disabled="isSaving" @click="handleSave">
          {{ isSaving ? t('common.saving') : t('orders.saveUpdate') }}
        </Button>
        <Button
          v-if="ordersStore.detail.shipment"
          variant="outline"
          @click="
            router.push({
              name: 'shipment-detail',
              params: { id: ordersStore.detail!.shipment!.id },
            })
          "
        >
          {{ t('orders.trackShipment') }}
        </Button>
      </div>
    </SectionCard>

    <SectionCard :title="t('orders.paymentTitle')">
      <template v-if="ordersStore.detail.payment">
        <p class="font-medium">
          {{ ordersStore.detail.payment.paymentCode }}
          · {{ ordersStore.detail.payment.method || '—' }}
        </p>
        <p class="mt-1 text-sm text-muted-foreground">
          {{ formatCurrency(ordersStore.detail.payment.amount) }}
          {{ t('orders.taxIncluded') }}
        </p>
        <StatusBadge
          :status="ordersStore.detail.payment.status"
          class="mt-2"
        />
      </template>
      <p v-else class="text-sm text-muted-foreground">{{ t('orders.noPayment') }}</p>
    </SectionCard>
  </div>

  <div
    v-else
    class="rounded-xl border border-dashed p-10 text-center text-muted-foreground"
  >
    {{ t('orders.orderNotFound') }}
  </div>
</template>
