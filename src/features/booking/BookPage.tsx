import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { User } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { bookGate } from '@/features/booking/book/BookGate.tsx'
import { CardScreen } from '@/features/booking/book/CardScreen.tsx'
import { DoneScreen } from '@/features/booking/book/DoneScreen.tsx'
import { BookFrame, Loading } from '@/features/booking/book/frame.tsx'
import { useBookSources, type BookSources } from '@/features/booking/book/sources.ts'
import { useBookScreen, useStepFocus, type BookScreen } from '@/features/booking/book/useBookScreen.ts'
import { WizardScreen, useSelectedService, type ServiceQuery } from '@/features/booking/book/WizardScreen.tsx'
import { readBookQuery, readStripeReturn, type BookQuery, type StripeReturn } from '@/features/booking/query.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './booking.css'

/** A new salon, service, master, or client in the address starts the wizard over. Stripe's return params do not. */
export function BookRoute() {
  const [params] = useSearchParams()
  const query = readBookQuery(params)
  const key = `${query.org}|${query.service}|${query.personnel}|${query.customer}`
  return <BookPage key={key} />
}

/** The address as it was when the page opened. */
function useOpeningAddress() {
  const [params] = useSearchParams()
  const [query] = useState(() => readBookQuery(params))
  const [stripeReturn] = useState<StripeReturn | null>(() => readStripeReturn(params))
  return { query, stripeReturn }
}

export function BookPage() {
  const user = useAuth().user
  const { query, stripeReturn } = useOpeningAddress()
  const sources = useBookSources(user, query)
  const book = useBookScreen(user, sources, stripeReturn)
  const service = useSelectedService(book.screen)
  const titleRef = useStepFocus(book.screen)
  if (!user) return null
  const resolvingReturn = Boolean(stripeReturn && !book.screen && !book.returnProblem)
  const gate = bookGate({ user, query, sources, resolvingReturn })
  if (gate) return gate
  return <BookScreens user={user} sources={sources} book={book} service={service} titleRef={titleRef} />
}

type BookScreensProps = {
  user: User
  sources: BookSources
  book: BookScreen
  service: ServiceQuery
  titleRef: ReturnType<typeof useStepFocus>
}

/** The open page: waiting for the wizard, a failed Stripe return, the wizard, the card, or done. */
function BookScreens({ user, sources, book, service, titleRef }: BookScreensProps) {
  const { screen, flow } = book
  const timeZone = sources.timeZone ?? ''
  const showMoscowDeadline = can(user.role, 'confirmVisits')
  if (!screen || !flow) return <WaitingScreen book={book} catalogReady={sources.catalogReady} />
  if (screen.kind === 'done') {
    const props = { booking: screen.booking, timeZone, service: service.data, showMoscowDeadline }
    return <DoneScreen {...props} />
  }
  if (screen.kind === 'card') {
    const props = { card: screen, service: service.data, showMoscowDeadline, titleRef, setScreen: book.setScreen }
    return <CardScreen {...props} />
  }
  const view = { wizard: screen.wizard, flow, sources, service, timeZone, today: sources.today ?? '' }
  return <WizardScreen view={{ ...view, patch: book.patchWizard, submit: book.submit }} titleRef={titleRef} />
}

function WaitingScreen({ book, catalogReady }: { book: BookScreen; catalogReady: boolean }) {
  if (!book.returnProblem) return <Loading bars={[72, 72]} />
  return (
    <BookFrame>
      <ErrorMessage>{book.returnProblem}</ErrorMessage>
      {catalogReady ? (
        <Button variant="primary" onClick={book.restart}>
          Записать снова
        </Button>
      ) : (
        <Skeleton height={72} />
      )}
    </BookFrame>
  )
}

export type { BookQuery }
