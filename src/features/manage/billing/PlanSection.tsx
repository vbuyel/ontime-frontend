import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { billingApi } from '@/api/billing.ts'
import type { Subscription } from '@/api/types.ts'
import { plural } from '@/features/common/planErrors.ts'
import {
  billingFailure,
  formatBillingMoment,
  formatPlanMoney,
  planTotal,
  readPlan,
  readPlanPrices,
  type PlanPrices,
  type PlanView,
} from '@/features/manage/billingView.ts'
import type { BillingPageState, Zone } from '@/features/manage/billing/useBillingPage.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

/** Same ranges as the calculator on the website, widened when the plan is already bigger. */
const MASTERS_MAX = 30
const SERVICES_MAX = 100

/** Choosing or changing the fixed plan: how many masters and services the organization pays for. */
export function PlanSection({ page }: { page: BillingPageState }) {
  const data = page.subscription.data
  const plan = data ? readPlan(data) : null
  const prices = data ? readPlanPrices(data) : null
  if (!plan || !prices) return null
  return (
    <section id="plan" className="billing-card manage__anchor" aria-label="Тариф">
      <h2>{plan.chosen ? 'Изменить тариф' : 'Выберите тариф'}</h2>
      <p className="billing-card__note">
        Тариф фиксирован: он задаёт, сколько мастеров и услуг можно добавить. Менять его можно один раз в месяц —
        месяц считается от начала оплаты подписки.
        {plan.chosen ? null : ' Первый выбор не считается изменением.'}
      </p>
      {/* A new key resets the sliders when the saved plan changes. */}
      <PlanCalc key={`${plan.personnel}:${plan.services}`} plan={plan} prices={prices} zone={page.zone} />
    </section>
  )
}

function useSavePlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (next: { personnel: number; services: number }) => billingApi.changePlan(next, { auth: true }),
    onSuccess: (subscription: Subscription) => {
      queryClient.setQueryData(['billing', 'subscription'], subscription)
      void queryClient.invalidateQueries({ queryKey: ['billing'] })
    },
  })
}

type PlanCalcProps = { plan: PlanView; prices: PlanPrices; zone: Zone }

function PlanCalc({ plan, prices, zone }: PlanCalcProps) {
  const [masters, setMasters] = useState(plan.chosen ? plan.personnel : Math.max(plan.usedPersonnel, 1))
  const [services, setServices] = useState(plan.chosen ? plan.services : Math.max(plan.usedServices, 1))
  const [confirming, setConfirming] = useState(false)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const save = useSavePlan()
  const locked = !plan.changeAvailable
  const unchanged = plan.chosen && masters === plan.personnel && services === plan.services
  const money = (value: number) => formatPlanMoney(value, prices.currency)
  const total = planTotal(prices, masters, services)

  function submit() {
    setSavedNote(null)
    save.mutate(
      { personnel: masters, services },
      {
        onSuccess: () => {
          setConfirming(false)
          setSavedNote(plan.chosen ? 'Тариф изменён.' : 'Тариф выбран.')
        },
      },
    )
  }

  return (
    <>
      <div className={`billing-calc${locked ? ' billing-calc--locked' : ''}`}>
        <CalcSlider
          label="Мастеров"
          value={masters}
          min={plan.usedPersonnel}
          max={Math.max(MASTERS_MAX, plan.personnel, plan.usedPersonnel)}
          used={plan.usedPersonnel}
          disabled={locked}
          onChange={setMasters}
        />
        <CalcSlider
          label="Услуг"
          value={services}
          min={plan.usedServices}
          max={Math.max(SERVICES_MAX, plan.services, plan.usedServices)}
          used={plan.usedServices}
          disabled={locked}
          onChange={setServices}
        />
        <p className="billing-calc__total">
          <span>Итого:</span> <strong>{money(total)}</strong>
          <span>/мес</span>
        </p>
      </div>
      <PlanStatus plan={plan} zone={zone} savedNote={savedNote} />
      {locked ? null : (
        <BusyButton
          variant="primary"
          pending={save.isPending && !confirming}
          busyLabel="Сохраняем…"
          disabled={unchanged || save.isPending}
          onClick={() => (plan.chosen ? setConfirming(true) : submit())}
        >
          {plan.chosen ? 'Изменить тариф' : 'Выбрать тариф'}
        </BusyButton>
      )}
      {save.isError && !confirming ? <ErrorMessage>{billingFailure(save.error)}</ErrorMessage> : null}
      {confirming ? (
        <ConfirmDialog
          title="Изменить тариф?"
          action={{ pending: save.isPending, error: save.isError ? billingFailure(save.error) : null }}
          confirmLabel="Изменить"
          busyLabel="Сохраняем…"
          cancelLabel="Не менять"
          onConfirm={submit}
          onClose={() => {
            save.reset()
            setConfirming(false)
          }}
        >
          <p className="billing-card__note">
            Новый тариф: {masters} {plural(masters, 'мастер', 'мастера', 'мастеров')} и {services}{' '}
            {plural(services, 'услуга', 'услуги', 'услуг')}, {money(total)} в месяц. Следующее изменение будет доступно
            только через месяц.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  )
}

function PlanStatus({ plan, zone, savedNote }: { plan: PlanView; zone: Zone; savedNote: string | null }) {
  if (savedNote) {
    return (
      <p className="billing-card__note" role="status">
        {savedNote}
      </p>
    )
  }
  if (plan.changeAvailable) return null
  const when = formatBillingMoment(plan.nextChangeAt, zone.timeZone, zone.zonePending)
  return <p className="billing-card__note">В этом месяце тариф уже менялся. Следующее изменение — {when}.</p>
}

type CalcSliderProps = {
  label: string
  value: number
  min: number
  max: number
  used: number
  disabled: boolean
  onChange: (value: number) => void
}

function CalcSlider({ label, value, min, max, used, disabled, onChange }: CalcSliderProps) {
  return (
    <label className="billing-calc__field">
      <span className="billing-calc__label">
        <span>{label}:</span> <b>{value}</b>
        {used > 0 ? <small>сейчас {used}</small> : null}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}
