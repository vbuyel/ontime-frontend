import { CheckoutButton } from '@/features/ai/page/CheckoutButton.tsx'
import type { AiPageState } from '@/features/ai/page/useAiPage.ts'
import { formatMoney } from '@/features/visits/format.ts'

const BEATS = [
  {
    title: 'Фото → результат',
    text: 'Загрузите своё фото и опишите стиль — готовое изображение появится через несколько секунд.',
  },
  { title: 'Без привязки к организации', text: 'Подписка личная: пользуйтесь ею в любом контексте OnTime.' },
  { title: 'Конфиденциальность', text: 'Оригинал фото удаляется сразу после генерации.' },
]

/** What the camera does, and the plan for those without a subscription. */
export function Discover({ page }: { page: AiPageState }) {
  return (
    <section className="ai__discover" aria-labelledby="ai-discover-title">
      <h2 id="ai-discover-title" className="ai__discover-title">
        Возможности <em>AI Камеры</em>
      </h2>
      <ul className="ai__beats">
        {BEATS.map((beat) => (
          <li key={beat.title}>
            <h3>{beat.title}</h3>
            <p>{beat.text}</p>
          </li>
        ))}
      </ul>
      {page.subscription.data && !page.active && page.price ? <Plan page={page} price={page.price} /> : null}
    </section>
  )
}

function Plan({ page, price }: { page: AiPageState; price: string }) {
  return (
    <div className="ai__plan">
      <p className="ai__plan-label">Подписка</p>
      <p className="ai__plan-price">
        {formatMoney(price, page.subscription.data?.currency || null)}
        <span>/мес</span>
      </p>
      <CheckoutButton returnedFromCheckout={page.awaitingPayment} />
    </div>
  )
}
