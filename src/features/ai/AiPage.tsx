import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { useSearchParams } from 'react-router'
import { checkoutAiSubscription, createCameraTicket, getAiSubscription } from '@/api/ai.ts'
import { isApiError } from '@/api/http.ts'
import type { AiSubscription } from '@/api/types.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './ai.css'

/**
 * The camera window is a static page with no session of its own. It asks this window
 * (same origin, checked on its side) for a fresh WebSocket ticket when it reconnects
 * after the previous one expired.
 */
;(window as unknown as { __ontimeCameraTicket?: () => Promise<string> }).__ontimeCameraTicket =
  async () => (await createCameraTicket({ auth: true })).ticket

function wantsOpenStudio(params: URLSearchParams): boolean {
  return params.get('open') === '1' || params.get('try') === '1'
}

/**
 * WebSocket URL for the live AI camera page (static HTML cannot read Vite env).
 * Backend health: GET /camera/health → { ws_url: "/stream", mode, … }.
 */
function resolveAiCameraWsUrl(): string {
  const explicit = import.meta.env.VITE_AI_CAMERA_WS_URL
  if (typeof explicit === 'string' && explicit.trim()) return explicit.trim()

  const api = import.meta.env.VITE_API_URL
  if (typeof api === 'string' && api.trim()) {
    const trimmed = api.trim()
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const url = new URL(trimmed)
        const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
        return `${protocol}//${url.host}/stream`
      } catch {
        /* fall through */
      }
    } else {
      // Same-origin path (Vite proxy): use the page host so ngrok HTTPS → wss works.
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      return `${protocol}//${window.location.host}/stream`
    }
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/stream`
}

export function AiPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [awaitingPayment] = useState(() => params.get('subscribed') === '1')
  const [studioOpen, setStudioOpen] = useState(() => wantsOpenStudio(params))
  const [cameraFailure, setCameraFailure] = useState<string | null>(null)
  const studioRef = useRef<HTMLElement | null>(null)
  const subscription = useQuery({
    queryKey: ['ai', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => getAiSubscription({ auth: true, signal }),
  })

  useEffect(() => {
    if (params.get('subscribed') !== '1') return
    void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
    const next = new URLSearchParams(params)
    next.delete('subscribed')
    setParams(next, { replace: true })
  }, [params, queryClient, setParams])

  useEffect(() => {
    if (!wantsOpenStudio(params)) return
    setStudioOpen(true)
    const next = new URLSearchParams(params)
    next.delete('open')
    next.delete('try')
    setParams(next, { replace: true })
  }, [params, setParams])

  useEffect(() => {
    if (!studioOpen || !studioRef.current) return
    studioRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [studioOpen])

  function openStudio() {
    setStudioOpen(true)
  }

  async function openAiCameraWindow() {
    setCameraFailure(null)
    const width = screen.availWidth || window.innerWidth || 1280
    const height = screen.availHeight || window.innerHeight || 900
    const features = [
      'popup=yes',
      `width=${width}`,
      `height=${height}`,
      'left=0',
      'top=0',
    ].join(',')
    // Open synchronously (inside the click) so popup blockers allow it; navigate once
    // the ticket is here. The ticket rides in the fragment, which never reaches a server.
    const win = window.open('about:blank', 'ontime-ai-camera', features)
    if (!win) return
    let ticket: string
    try {
      ticket = (await createCameraTicket({ auth: true })).ticket
    } catch (error) {
      win.close()
      setCameraFailure(isApiError(error) ? error.detail || 'Не удалось открыть AI Камеру' : 'Нет соединения с сервером')
      return
    }
    win.location.href =
      `/ai-camera/index.html?v=hud-crop-png-1&ws=${encodeURIComponent(resolveAiCameraWsUrl())}` +
      `#ticket=${encodeURIComponent(ticket)}`
    try {
      win.focus()
      win.moveTo?.(0, 0)
      win.resizeTo?.(width, height)
    } catch {
      /* popup APIs may be restricted */
    }
  }

  const active = subscription.data?.active === true
  const price = subscription.data ? moneyText(subscription.data.price_amount) : null
  const heroRef = useRef<HTMLElement>(null)
  const [orbStyle, setOrbStyle] = useState<CSSProperties>({
    '--orb-x': '0px',
    '--orb-y': '0px',
    '--orb-rx': '-15deg',
    '--orb-ry': '0deg',
    '--orb-scale': '1',
  } as CSSProperties)
  const reduceMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion:reduce)').matches,
  )

  const onHeroPointer = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (reduceMotion.current) return
    const el = heroRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setOrbStyle({
      '--orb-x': `${nx * 36}px`,
      '--orb-y': `${ny * 28}px`,
      '--orb-rx': `${-15 + ny * -12}deg`,
      '--orb-ry': `${nx * 18}deg`,
      '--orb-scale': `${1 + Math.min(0.08, Math.hypot(nx, ny) * 0.12)}`,
    } as CSSProperties)
  }, [])

  const onHeroLeave = useCallback(() => {
    setOrbStyle({
      '--orb-x': '0px',
      '--orb-y': '0px',
      '--orb-rx': '-15deg',
      '--orb-ry': '0deg',
      '--orb-scale': '1',
    } as CSSProperties)
  }, [])

  return (
    <div className="ai">
      <section
        className="ai__hero"
        aria-labelledby="ai-brand"
        ref={heroRef}
        onPointerMove={onHeroPointer}
        onPointerLeave={onHeroLeave}
      >
        <div className="ai__hero-plane" aria-hidden="true" style={orbStyle}>
          <span className="ai__orb ai__orb--a" />
          <span className="ai__orb ai__orb--b" />
        </div>
        <div className="ai__hero-body">
          <p className="ai__product">
            On<b>Time</b>
          </p>
          <h1 id="ai-brand" className="ai__brand">
            AI Камера
          </h1>
          <p className="ai__headline">Увидьте образ до визита</p>
          <p className="ai__support">
            Живая камера с AI-фильтром в реальном времени — подписка не привязана к организации.
          </p>
          <div className="ai__cta">
            <Button
              variant="primary"
              className="ai__cta-primary"
              onClick={openStudio}
              disabled={subscription.isPending && !studioOpen}
            >
              {active ? 'Открыть AI Камеру' : 'Попробовать без подписки'}
            </Button>
            {!active && !subscription.isPending && subscription.data ? (
              <CheckoutButton returnedFromCheckout={awaitingPayment} />
            ) : null}
          </div>
          {!active && !subscription.isPending ? (
            <p className="ai__fineprint">Можно открыть камеру сразу — оплата не нужна для этой сессии.</p>
          ) : null}
        </div>
      </section>

      {!studioOpen ? (
        <section className="ai__discover" aria-labelledby="ai-discover-title">
          <h2 id="ai-discover-title" className="ai__discover-title">
            Возможности <em>AI Камеры</em>
          </h2>
          <ul className="ai__beats">
            <li>
              <h3>Фильтр в реальном времени</h3>
              <p>Опишите стиль в промпте — обработанный кадр приходит по WebSocket на живой превью.</p>
            </li>
            <li>
              <h3>Без привязки к организации</h3>
              <p>Подписка на AI Камеру личная: пользуйтесь ею в любом контексте OnTime.</p>
            </li>
            <li>
              <h3>Передняя и задняя камера</h3>
              <p>Переключайте камеры и запускайте поток одним касанием на телефоне.</p>
            </li>
          </ul>
          {subscription.data && !active && price ? (
            <div className="ai__plan">
              <p className="ai__plan-label">Подписка</p>
              <p className="ai__plan-price">
                {formatMoney(price, subscription.data.currency || null)}
                <span> / месяц</span>
              </p>
              <p className="ai__plan-quota">До {subscription.data.monthly_quota} сессий в месяц</p>
              <CheckoutButton returnedFromCheckout={awaitingPayment} />
            </div>
          ) : null}
        </section>
      ) : null}

      {studioOpen ? (
        <section className="ai__studio" ref={studioRef} aria-labelledby="ai-studio-title">
          <div className="ai__studio-head">
            <h2 id="ai-studio-title">AI Камера</h2>
            <p className="ai__note">
              {active
                ? 'Подписка активна. Запустите поток и опишите желаемый фильтр.'
                : 'Режим без подписки. Если сервер ограничит доступ, оформите подписку ниже.'}
            </p>
          </div>
          {subscription.isPending ? (
            <div className="ai__panel" aria-busy="true">
              <Skeleton height={20} />
              <Skeleton height={20} width="70%" />
              <Skeleton height={320} />
            </div>
          ) : (
            <>
              {subscription.isError ? (
                <div className="ai__panel">
                  <ErrorMessage>{errorText(subscription.error)}</ErrorMessage>
                  <Button variant="normal" onClick={() => void subscription.refetch()}>
                    Повторить
                  </Button>
                </div>
              ) : null}
              {subscription.data?.active ? (
                <>
                  <p className="ai__badge ai__badge--ok" role="status">
                    ● Подписка активна
                  </p>
                  <dl className="ai__facts">
                    <dt>Доступ</dt>
                    <dd>Есть</dd>
                    {price ? (
                      <>
                        <dt>Цена</dt>
                        <dd>{formatMoney(price, subscription.data.currency || null)}</dd>
                      </>
                    ) : null}
                    <dt>Осталось в этом месяце</dt>
                    <dd>
                      {quotaLeft(subscription.data.used_this_month, subscription.data.monthly_quota)} из{' '}
                      {subscription.data.monthly_quota}
                    </dd>
                  </dl>
                </>
              ) : subscription.data ? (
                <p className="ai__badge" role="status">
                  ● Без подписки
                </p>
              ) : null}
              <div className="ai__camera-panel">
                <p className="ai__camera-panel-lead">
                  Живая AI Камера открывается в отдельном окне — удобнее для полноэкранного
                  превью и доступа к камере.
                </p>
                <Button
                  variant="primary"
                  className="ai__cta-primary"
                  onClick={() => void openAiCameraWindow()}
                >
                  Открыть AI Камеру
                </Button>
                {cameraFailure ? <ErrorMessage>{cameraFailure}</ErrorMessage> : null}
              </div>
              {subscription.data && !subscription.data.active ? (
                <div className="ai__subscribe-row">
                  <CheckoutButton returnedFromCheckout={awaitingPayment} />
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </div>
  )
}

function CheckoutButton({ returnedFromCheckout }: { returnedFromCheckout: boolean }) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function openCheckout() {
    if (pending) return
    setPending(true)
    setFailure(null)
    try {
      const { url } = await checkoutAiSubscription({ auth: true })
      if (!isHttpUrl(url)) {
        setFailure('Не удалось открыть оплату')
        setPending(false)
        return
      }
      window.location.assign(url)
    } catch (error) {
      setPending(false)
      setFailure(checkoutFailure(error))
    }
  }

  return (
    <div className="ai__checkout">
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      {returnedFromCheckout && !failure ? (
        <p className="ai__note" role="status">
          Оплата ещё не подтверждена. Доступ появится, когда она пройдёт.
        </p>
      ) : null}
      <Button variant="normal" disabled={pending} aria-busy={pending || undefined} onClick={() => void openCheckout()}>
        {pending ? 'Открываем оплату…' : 'Оформить подписку'}
      </Button>
    </div>
  )
}

function quotaLeft(used: number, quota: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(quota)) return 0
  return Math.max(0, quota - used)
}

function moneyText(amount: AiSubscription['price_amount'] | number): string | null {
  if (typeof amount === 'number' && Number.isFinite(amount)) return String(amount)
  if (typeof amount === 'string' && amount.trim() !== '') return amount.trim()
  return null
}

function checkoutFailure(error: unknown): string {
  if (!isApiError(error)) return 'Нет соединения с сервером'
  if (error.status === 409 && error.detail === 'The AI subscription is not available') return 'Подписка сейчас недоступна.'
  if (error.status === 429) {
    return error.retryAfter != null && error.retryAfter > 0
      ? `Слишком много попыток. Повторите через ${error.retryAfter} с.`
      : 'Слишком много попыток.'
  }
  return error.detail || 'Не удалось открыть оплату'
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}
