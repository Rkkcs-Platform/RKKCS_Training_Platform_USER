import { ref } from 'vue'

interface NavigatorUAData {
  brands?: Array<{ brand: string; version: string }>
  mobile?: boolean
  platform?: string
  getHighEntropyValues?: (
    hints: string[],
  ) => Promise<{
    model?: string
    platform?: string
    platformVersion?: string
    architecture?: string
    bitness?: string
    fullVersionList?: Array<{ brand: string; version: string }>
  }>
}

interface NetworkInformationLike {
  effectiveType?: string
  downlink?: number
}

export interface FullClientBrowserMeta {
  fullBrowser: string
  os: string
  screen: string
  viewport: string
  dpr: number
  platform: string
  touchPoints: number
  language: string
  timezone: string
  network?: string
}

export interface GpsPingPayload {
  permission: 'granted' | 'denied' | 'unavailable' | 'timeout'
  lat?: number
  lng?: number
  accuracy?: number
  errorMessage?: string
}

const SAMSUNG_PREFIX_MAP: Array<[RegExp, string]> = [
  [/^SM-A05/i, 'Samsung A05'],
  [/^SM-A06/i, 'Samsung A06'],
  [/^SM-A14/i, 'Samsung A14'],
  [/^SM-A15/i, 'Samsung A15'],
  [/^SM-A16/i, 'Samsung A16'],
  [/^SM-A17/i, 'Samsung A17'],
  [/^SM-A25/i, 'Samsung A25'],
  [/^SM-A26/i, 'Samsung A26'],
  [/^SM-A34/i, 'Samsung A34'],
  [/^SM-A35/i, 'Samsung A35'],
  [/^SM-A36/i, 'Samsung A36'],
  [/^SM-A54/i, 'Samsung A54'],
  [/^SM-A55/i, 'Samsung A55'],
  [/^SM-A56/i, 'Samsung A56'],
  [/^SM-S938/i, 'Samsung S25 Ultra'],
  [/^SM-S93/i, 'Samsung S25'],
  [/^SM-S928/i, 'Samsung S24 Ultra'],
  [/^SM-S92/i, 'Samsung S24'],
  [/^SM-S91/i, 'Samsung S23'],
  [/^SM-S90/i, 'Samsung S22'],
  [/^SM-G99/i, 'Samsung S21'],
]

function friendlyModelName(rawModel: string): string {
  const m = rawModel.trim()
  if (!m || m === 'K') return ''
  for (const [regex, friendly] of SAMSUNG_PREFIX_MAP) {
    if (regex.test(m)) return friendly
  }
  if (/^SM-/i.test(m)) return `Samsung (${m})`
  if (/^Pixel/i.test(m)) return `Google ${m}`
  if (/^CPH\d+/i.test(m)) return `OPPO (${m})`
  if (/^RMX\d+/i.test(m)) return `Realme (${m})`
  return m
}

function parseBrowserFromUA(ua: string): { short: string; full: string } {
  if (/CocCocBrowser\/([\d.]+)/i.test(ua)) {
    const v = ua.match(/CocCocBrowser\/([\d.]+)/i)?.[1] ?? ''
    return { short: 'Cốc Cốc', full: `Cốc Cốc ${v}`.trim() }
  }
  if (/Zalo/i.test(ua)) return { short: 'Zalo WebView', full: 'Zalo In-App Browser' }
  if (/FBAN|FBAV/i.test(ua)) return { short: 'Facebook WebView', full: 'Facebook In-App Browser' }
  if (/EdgA?\/([\d.]+)/i.test(ua)) {
    const fullV = ua.match(/EdgA?\/([\d.]+)/i)?.[1] ?? ''
    const major = fullV.split('.')[0]
    return { short: major ? `Edge ${major}` : 'Edge', full: `Edge ${fullV}`.trim() }
  }
  if (/OPR\/([\d.]+)/i.test(ua)) {
    const fullV = ua.match(/OPR\/([\d.]+)/i)?.[1] ?? ''
    return { short: 'Opera', full: `Opera ${fullV}`.trim() }
  }
  if (/CriOS\/([\d.]+)/i.test(ua)) {
    const fullV = ua.match(/CriOS\/([\d.]+)/i)?.[1] ?? ''
    const major = fullV.split('.')[0]
    return { short: major ? `Chrome ${major}` : 'Chrome', full: `Chrome iOS ${fullV}`.trim() }
  }
  if (/Chrome\/([\d.]+)/i.test(ua)) {
    const fullV = ua.match(/Chrome\/([\d.]+)/i)?.[1] ?? ''
    const major = fullV.split('.')[0]
    return { short: major ? `Chrome ${major}` : 'Chrome', full: `Chrome ${fullV}`.trim() }
  }
  if (/(?:Firefox|FxiOS)\/([\d.]+)/i.test(ua)) {
    const fullV = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/i)?.[1] ?? ''
    const major = fullV.split('.')[0]
    return { short: major ? `Firefox ${major}` : 'Firefox', full: `Firefox ${fullV}`.trim() }
  }
  if (/Version\/([\d.]+).*Safari/i.test(ua)) {
    const fullV = ua.match(/Version\/([\d.]+)/i)?.[1] ?? ''
    return { short: 'Safari', full: `Safari ${fullV}`.trim() }
  }
  if (/Safari\//i.test(ua)) return { short: 'Safari', full: 'Safari' }
  return { short: 'Browser', full: 'Browser' }
}

function parseOsFromUA(ua: string): string {
  const android = ua.match(/Android\s+([\d.]+)/i)
  if (android?.[1]) return `Android ${android[1]}`
  const ios = ua.match(/(?:CPU iPhone OS|CPU OS)\s+([\d_]+)/i)
  if (ios?.[1]) return `iOS ${ios[1].replace(/_/g, '.')}`
  if (/Windows NT 10\.0/i.test(ua)) return 'Windows 10/11'
  if (/Windows NT/i.test(ua)) return 'Windows'
  const mac = ua.match(/Mac OS X\s+([\d_]+)/i)
  if (mac?.[1]) return `macOS ${mac[1].replace(/_/g, '.')}`
  if (/Linux/i.test(ua)) return 'Linux'
  return 'Unknown OS'
}

function parseDeviceFromUA(ua: string): string {
  const androidMatch = ua.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i)
  if (androidMatch?.[1]) {
    const model = friendlyModelName(androidMatch[1])
    if (model) return model
  }
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) return 'Điện thoại Android'
  if (/Windows NT/i.test(ua)) return 'Windows PC'
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac'
  if (/Linux/i.test(ua)) return 'Linux PC'
  return 'Unknown Device'
}

const initialUA = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const parsedBrowser = parseBrowserFromUA(initialUA)

const cachedInfo = {
  device: initialUA ? parseDeviceFromUA(initialUA) : 'Unknown',
  browser: parsedBrowser.short,
  fullBrowser: parsedBrowser.full,
  os: initialUA ? parseOsFromUA(initialUA) : 'Unknown OS',
}

let initialized = false

export function initClientDeviceDetection(): void {
  if (initialized || typeof navigator === 'undefined') return
  initialized = true

  const uaData = (navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData
  if (uaData?.getHighEntropyValues) {
    void uaData
      .getHighEntropyValues([
        'model',
        'platform',
        'platformVersion',
        'architecture',
        'bitness',
        'fullVersionList',
      ])
      .then((values) => {
        if (values.model) {
          const friendly = friendlyModelName(values.model)
          if (friendly) {
            cachedInfo.device = friendly
          }
        }
        if (values.platform) {
          const ver = values.platformVersion?.trim()
          if (values.platform === 'Windows' && ver) {
            const major = Number(ver.split('.')[0])
            const winName = major >= 13 ? 'Windows 11' : 'Windows 10'
            cachedInfo.os = values.bitness ? `${winName} (${values.bitness}-bit)` : winName
          } else if (ver && ver !== '0.0.0') {
            cachedInfo.os = `${values.platform} ${ver}`
          }
        }
        const realBrand = values.fullVersionList?.find(
          (b) => !/Not.?A.?Brand|Chromium/i.test(b.brand),
        )
        if (realBrand) {
          cachedInfo.fullBrowser = `${realBrand.brand} ${realBrand.version}`
        }
      })
      .catch(() => undefined)
  }
}

export function getClientDeviceInfo(): { device: string; browser: string } {
  initClientDeviceDetection()
  return { device: cachedInfo.device, browser: cachedInfo.browser }
}

export function getEncodedClientMeta(): string {
  initClientDeviceDetection()
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return ''

  const dpr = Number((window.devicePixelRatio || 1).toFixed(2))
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection
  const network = conn?.effectiveType
    ? conn.downlink
      ? `${conn.effectiveType.toUpperCase()} (~${conn.downlink}Mbps)`
      : conn.effectiveType.toUpperCase()
    : undefined

  let timezone = ''
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    timezone = ''
  }

  const meta: FullClientBrowserMeta = {
    fullBrowser: cachedInfo.fullBrowser,
    os: cachedInfo.os,
    screen: `${window.screen?.width ?? 0}x${window.screen?.height ?? 0}`,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    dpr,
    platform: navigator.platform || '',
    touchPoints: navigator.maxTouchPoints ?? 0,
    language: navigator.language || '',
    timezone,
    network,
  }

  return encodeURIComponent(JSON.stringify(meta))
}

// --- Setting-driven GPS Location Tracking ---
const GPS_GRANTED_STORAGE_KEY = 'rkk_csj_gps_always_granted'
const GPS_REFRESH_INTERVAL_MS = 5 * 60 * 1000 // Refresh silently every 5m when granted

export const gpsPromptModalOpen = ref(false)
export const gpsRequesting = ref(false)

const gpsState: {
  enabled: boolean
  promptedThisSession: boolean
  checkInProgress: boolean
  permission: 'granted' | 'denied' | 'prompt' | 'disabled' | 'unavailable' | 'timeout'
  gpsError?: string
  lat?: number
  lng?: number
  accuracy?: number
  lastFetchedAt: number
} = {
  enabled: false,
  promptedThisSession: false,
  checkInProgress: false,
  permission: 'disabled',
  lastFetchedAt: 0,
}

let locationPingReporter: ((payload: GpsPingPayload) => void) | undefined
let lastReportedSignature = ''

function emitLocationPingOnce(payload: GpsPingPayload): void {
  if (!locationPingReporter) return
  const sig = `${payload.permission}:${payload.errorMessage ?? ''}:${
    typeof payload.lat === 'number' ? payload.lat.toFixed(3) : ''
  }`
  if (sig === lastReportedSignature) return
  lastReportedSignature = sig
  locationPingReporter(payload)
}

function persistGrantedHint(granted: boolean): void {
  try {
    if (granted) {
      localStorage.setItem(GPS_GRANTED_STORAGE_KEY, '1')
    } else {
      localStorage.removeItem(GPS_GRANTED_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

async function queryGeolocationPermissionState(): Promise<'granted' | 'denied' | 'prompt'> {
  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' })
      status.onchange = () => {
        if (!gpsState.enabled) return
        if (status.state === 'granted') {
          gpsPromptModalOpen.value = false
          gpsState.promptedThisSession = true
          requestBrowserGps(true)
        } else if (status.state === 'denied' && !gpsRequesting.value) {
          gpsState.permission = 'denied'
          persistGrantedHint(false)
        }
      }
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state
      }
    } catch {
      // Fallback when permissions.query('geolocation') is unsupported
    }
  }

  try {
    if (localStorage.getItem(GPS_GRANTED_STORAGE_KEY) === '1') {
      return 'granted'
    }
  } catch {
    // Ignore storage errors
  }

  return 'prompt'
}

function requestBrowserGps(emitPing: boolean): void {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    gpsRequesting.value = false
    gpsPromptModalOpen.value = false
    return
  }

  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    gpsRequesting.value = false
    gpsPromptModalOpen.value = false
    gpsState.permission = 'denied'
    gpsState.gpsError = 'Trình duyệt yêu cầu HTTPS để truy cập GPS'
    if (emitPing) {
      emitLocationPingOnce({
        permission: 'denied',
        errorMessage: gpsState.gpsError,
      })
    }
    return
  }

  const startedAt = Date.now()

  const handleSuccess = (pos: GeolocationPosition) => {
    gpsState.permission = 'granted'
    gpsState.gpsError = undefined
    gpsState.lat = pos.coords.latitude
    gpsState.lng = pos.coords.longitude
    gpsState.accuracy = pos.coords.accuracy
    gpsState.lastFetchedAt = Date.now()
    persistGrantedHint(true)

    gpsRequesting.value = false
    gpsPromptModalOpen.value = false

    if (emitPing) {
      emitLocationPingOnce({
        permission: 'granted',
        lat: gpsState.lat,
        lng: gpsState.lng,
        accuracy: gpsState.accuracy,
      })
    }
  }

  const handleFinalError = (err: GeolocationPositionError) => {
    gpsState.lastFetchedAt = Date.now()
    gpsRequesting.value = false
    gpsPromptModalOpen.value = false
    const elapsed = Date.now() - startedAt

    if (err.code === 1) {
      gpsState.permission = 'denied'
      persistGrantedHint(false)
      gpsState.gpsError =
        elapsed < 450
          ? 'Trình duyệt hoặc Cài đặt máy đang chặn sẵn quyền Vị trí (code 1)'
          : 'Người dùng từ chối quyền vị trí (code 1)'

      if (emitPing) {
        emitLocationPingOnce({
          permission: 'denied',
          errorMessage: gpsState.gpsError,
        })
      }
      return
    }

    if (err.code === 2) {
      gpsState.permission = 'unavailable'
      gpsState.gpsError = 'Thiết bị đang tắt Vị trí (GPS) hệ thống (code 2)'
      if (emitPing) {
        emitLocationPingOnce({
          permission: 'unavailable',
          errorMessage: gpsState.gpsError,
        })
      }
      return
    }

    gpsState.permission = 'timeout'
    gpsState.gpsError = 'Quá thời gian chờ phản hồi vị trí (code 3)'
    if (emitPing) {
      emitLocationPingOnce({
        permission: 'timeout',
        errorMessage: gpsState.gpsError,
      })
    }
  }

  // Stage 1: Request high accuracy GPS silently in background
  navigator.geolocation.getCurrentPosition(
    handleSuccess,
    (stage1Err) => {
      // Stage 2: Indoors on Android 4G/Wi-Fi, fallback silently to fast Fused Network location
      if (stage1Err.code === 2 || stage1Err.code === 3) {
        navigator.geolocation.getCurrentPosition(handleSuccess, handleFinalError, {
          enableHighAccuracy: false,
          timeout: 10_000,
          maximumAge: 300_000,
        })
        return
      }
      handleFinalError(stage1Err)
    },
    {
      enableHighAccuracy: true,
      timeout: 15_000,
      maximumAge: 120_000,
    },
  )
}

/**
 * Triggered directly from the user's click on the Shift Verification modal.
 * Fires getCurrentPosition synchronously within the user gesture, then immediately
 * closes our custom modal so the user's workflow is never blocked or interrupted.
 */
export function confirmShiftLocationGps(): void {
  if (gpsRequesting.value) return
  gpsRequesting.value = true
  gpsState.promptedThisSession = true

  try {
    requestBrowserGps(true)
  } catch {
    // Never fail or block UI if geolocation throws synchronously
  } finally {
    // Close our modal right away so the screen stays bright & unblocked for
    // the native browser permission prompt (and never freezes if phone GPS is off)
    setTimeout(() => {
      gpsPromptModalOpen.value = false
      gpsRequesting.value = false
    }, 150)
  }
}

export function syncGpsTrackingSetting(
  enabled: boolean,
  onResolved?: (payload: GpsPingPayload) => void,
): void {
  gpsState.enabled = enabled

  if (!enabled) {
    gpsState.permission = 'disabled'
    gpsState.gpsError = undefined
    gpsPromptModalOpen.value = false
    gpsRequesting.value = false
    return
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return
  }

  if (onResolved) {
    locationPingReporter = onResolved
  }

  if (gpsState.checkInProgress || gpsPromptModalOpen.value || gpsRequesting.value) {
    return
  }

  const now = Date.now()

  // Already resolved earlier in this session: only refresh silently if granted & stale
  if (gpsState.promptedThisSession) {
    if (
      gpsState.permission === 'granted' &&
      now - gpsState.lastFetchedAt > GPS_REFRESH_INTERVAL_MS
    ) {
      requestBrowserGps(false)
    }
    return
  }

  gpsState.checkInProgress = true
  if (gpsState.permission === 'disabled') {
    gpsState.permission = 'prompt'
  }

  void queryGeolocationPermissionState()
    .then((permState) => {
      gpsState.checkInProgress = false
      if (!gpsState.enabled) return

      if (permState === 'granted') {
        // User previously selected "Always allow" -> never show modal or browser popup!
        gpsState.promptedThisSession = true
        gpsPromptModalOpen.value = false
        requestBrowserGps(true)
        return
      }

      if (permState === 'denied') {
        // Permanently blocked in browser settings -> record once and fallback to IP
        gpsState.promptedThisSession = true
        gpsState.permission = 'denied'
        gpsState.gpsError = 'Trình duyệt đã đặt Chặn vị trí cho trang này'
        gpsState.lastFetchedAt = Date.now()
        persistGrantedHint(false)
        emitLocationPingOnce({
          permission: 'denied',
          errorMessage: gpsState.gpsError,
        })
        return
      }

      // Permission is 'prompt' -> display custom Shift Verification modal first
      gpsPromptModalOpen.value = true
    })
    .catch(() => {
      gpsState.checkInProgress = false
    })
}

export function getClientGeoHeader(): string {
  if (!gpsState.enabled) return ''
  if (
    gpsState.permission === 'granted' &&
    typeof gpsState.lat === 'number' &&
    typeof gpsState.lng === 'number'
  ) {
    return `${gpsState.lat},${gpsState.lng},${Math.round(gpsState.accuracy ?? 0)},granted`
  }
  const errPart = gpsState.gpsError ? encodeURIComponent(gpsState.gpsError) : ''
  return `,,,${gpsState.permission},${errPart}`
}

const SESSION_KEY = 'rkk_csj_session_id'

export function getClientSessionId(): string {
  if (typeof sessionStorage === 'undefined') return ''
  let id = sessionStorage.getItem(SESSION_KEY)
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    sessionStorage.setItem(SESSION_KEY, id)
  }
  return id
}
