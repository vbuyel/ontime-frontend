import { CheckoutButton } from '@/features/ai/page/CheckoutButton.tsx'
import type { AiPageState } from '@/features/ai/page/useAiPage.ts'
import { useHeroOrb } from '@/features/ai/page/useHeroOrb.ts'
import { Button } from '@/ui/Button.tsx'

export function Hero({ page }: { page: AiPageState }) {
  const orb = useHeroOrb()
  return (
    <section
      className="ai__hero"
      aria-labelledby="ai-brand"
      ref={orb.heroRef}
      onPointerMove={orb.onPointerMove}
      onPointerLeave={orb.onPointerLeave}
    >
      <div className="ai__hero-plane" aria-hidden="true" style={orb.orbStyle}>
        <span className="ai__orb ai__orb--a" />
        <span className="ai__orb ai__orb--b" />
      </div>
      <HeroBody page={page} />
    </section>
  )
}

function HeroBody({ page }: { page: AiPageState }) {
  const { active, subscription } = page
  return (
    <div className="ai__hero-body">
      <HeroTitle />
      <p className="ai__headline">Увидьте образ до визита</p>
      <p className="ai__support">
        Загрузите фото, опишите желаемый образ — и получите результат. Подписка не привязана к организации.
      </p>
      <HeroActions page={page} />
      {!active && !subscription.isPending ? (
        <p className="ai__fineprint">Для генерации нужна активная подписка.</p>
      ) : null}
    </div>
  )
}

function HeroTitle() {
  return (
    <>
      <p className="ai__product">
        On<b>Time</b>
      </p>
      <h1 id="ai-brand" className="ai__brand">
        AI Камера
      </h1>
    </>
  )
}

function HeroActions({ page }: { page: AiPageState }) {
  const { active, subscription } = page
  return (
    <div className="ai__cta">
      <Button
        variant="primary"
        className="ai__cta-primary"
        onClick={page.openStudio}
        disabled={subscription.isPending && !page.studioOpen}
      >
        {active ? 'Создать образ' : 'Посмотреть, как это работает'}
      </Button>
      {!active && !subscription.isPending && subscription.data ? (
        <CheckoutButton returnedFromCheckout={page.awaitingPayment} />
      ) : null}
    </div>
  )
}
