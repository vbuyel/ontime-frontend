import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { billingApi } from '@/api/billing.ts'
import type { Invoice } from '@/api/types.ts'
import { billingFailure, formatBillingMoment, readInvoices, type InvoiceView } from '@/features/manage/billingView.ts'
import type { BillingPageState, Zone } from '@/features/manage/billing/useBillingPage.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Status } from '@/ui/Status.tsx'

export function InvoicesSection({ page }: { page: BillingPageState }) {
  return (
    <section id="invoices" className="billing-card manage__anchor" aria-label="Счета">
      <h2>Счета</h2>
      <InvoicesState page={page} />
    </section>
  )
}

function InvoicesState({ page }: { page: BillingPageState }) {
  const { invoices } = page
  const rows = invoices.data ? readInvoices(invoices.data) : null
  if (invoices.isPending) return <LoadingBlock className="manage__list" bars={[88, 88]} />
  if (invoices.isError || (invoices.isSuccess && rows === null)) {
    const message = invoices.error ? errorText(invoices.error) : 'Сервер вернул непонятный ответ'
    return <RetryBlock className="manage__list" message={message} onRetry={() => void invoices.refetch()} />
  }
  if (!rows || rows.length === 0) return <EmptyState title="Счетов пока нет" />
  return <InvoiceList rows={rows} zone={page.zone} />
}

/** Puts the paid invoice into the list, reloads the list and the subscription; returns the note. */
function usePublishPaid() {
  const queryClient = useQueryClient()
  return (invoice: Invoice): string => {
    queryClient.setQueryData<Invoice[]>(['billing', 'invoices'], (current) =>
      current?.map((item) => (item.id === invoice.id ? invoice : item)),
    )
    void queryClient.invalidateQueries({ queryKey: ['billing', 'invoices'] })
    void queryClient.invalidateQueries({ queryKey: ['billing', 'subscription'] })
    return paidText(invoice)
  }
}

function paidText(invoice: Invoice): string {
  return invoice.status === 'paid' ? 'Счёт оплачен.' : 'Статус счёта обновлён.'
}

/** Paying one invoice at a time; the outcome note or the error belongs to the list. */
function usePayInvoice() {
  const publishPaid = usePublishPaid()
  const [payingId, setPayingId] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null)
  const [paidNote, setPaidNote] = useState<string | null>(null)
  const pay = useMutation({
    mutationFn: (id: string) => billingApi.payInvoice(id, { auth: true }),
    onSuccess: (invoice) => setPaidNote(publishPaid(invoice)),
    onError: (payError, id) => setFailure({ id, text: billingFailure(payError) }),
    onSettled: () => setPayingId(null),
  })
  function start(id: string) {
    setPaidNote(null)
    setFailure(null)
    setPayingId(id)
    pay.mutate(id)
  }
  return { payingId, failure, paidNote, start }
}

type Payments = ReturnType<typeof usePayInvoice>

function InvoiceList({ rows, zone }: { rows: InvoiceView[]; zone: Zone }) {
  const payments = usePayInvoice()
  return (
    <div className="manage__list">
      {payments.paidNote ? (
        <p className="billing-card__note" role="status">
          {payments.paidNote}
        </p>
      ) : null}
      {rows.map((invoice) => (
        <InvoiceCard key={invoice.id} invoice={invoice} zone={zone} payments={payments} />
      ))}
    </div>
  )
}

function InvoiceCard({ invoice, zone, payments }: { invoice: InvoiceView; zone: Zone; payments: Payments }) {
  const moment = (iso: string) => formatBillingMoment(iso, zone.timeZone, zone.zonePending)
  return (
    <ListCard title={invoice.period} meta={invoice.total}>
      <Status tone={invoice.statusTone}>{invoice.statusLabel}</Status>
      {invoice.penaltyPercentage > 0 ? (
        <span className="visit-row__line">Надбавка {invoice.penaltyPercentage}%</span>
      ) : null}
      {invoice.dueAt ? <span className="visit-row__line">Срок: {moment(invoice.dueAt)}</span> : null}
      {invoice.paidAt ? <span className="visit-row__line">Оплачен: {moment(invoice.paidAt)}</span> : null}
      {payments.failure?.id === invoice.id ? <ErrorMessage>{payments.failure.text}</ErrorMessage> : null}
      {invoice.payable ? <PayButton invoice={invoice} payments={payments} /> : null}
    </ListCard>
  )
}

function PayButton({ invoice, payments }: { invoice: InvoiceView; payments: Payments }) {
  return (
    <div className="visit-row__action">
      <BusyButton
        variant="primary"
        pending={payments.payingId === invoice.id}
        disabled={payments.payingId !== null}
        busyLabel="Оплачиваем…"
        onClick={() => payments.start(invoice.id)}
      >
        Оплатить счёт
      </BusyButton>
    </div>
  )
}
