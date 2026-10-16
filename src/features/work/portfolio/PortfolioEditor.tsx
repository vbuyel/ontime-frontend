import { useState } from 'react'
import { Link } from 'react-router'
import type { PortfolioItem } from '@/api/types.ts'
import { AddWorkForm } from '@/features/work/portfolio/AddWorkForm.tsx'
import { DeleteWorkDialog } from '@/features/work/portfolio/DeleteWorkDialog.tsx'
import {
  useMoveWork,
  usePortfolio,
  useRefreshPortfolio,
  useTaskLock,
} from '@/features/work/portfolio/usePortfolio.ts'
import { WorkCard } from '@/features/work/portfolio/WorkCard.tsx'
import { failureText, portfolioFailure } from '@/features/work/portfolioForm.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import '@/features/work/portfolio.css'

type PortfolioEditorProps = {
  personnelId: string
  organizationId: string
  headingLevel?: 1 | 2
}

/** Everything the editor's sections share: the lock, reloading, moving and the work being deleted. */
function useEditor(personnelId: string) {
  const { portfolio, items } = usePortfolio(personnelId)
  const lock = useTaskLock()
  const refresh = useRefreshPortfolio(personnelId)
  const moves = useMoveWork(personnelId, lock.run, refresh)
  const [removing, setRemoving] = useState<PortfolioItem | null>(null)
  function askDelete(item: PortfolioItem) {
    moves.setActionError(null)
    setRemoving(item)
  }
  return { personnelId, portfolio, items, ...lock, refresh, ...moves, removing, setRemoving, askDelete }
}

type Editor = ReturnType<typeof useEditor>

export function PortfolioEditor({ personnelId, organizationId, headingLevel = 1 }: PortfolioEditorProps) {
  const editor = useEditor(personnelId)
  const Title = headingLevel === 1 ? 'h1' : 'h2'
  return (
    <div className="portfolio-page">
      <Title>Портфолио</Title>
      <p className="portfolio-page__note">На витрине работы идут в том же порядке.</p>
      {organizationId ? (
        <Link className="text-link" to={`/b/${organizationId}/masters/${personnelId}`}>
          Открыть на витрине
        </Link>
      ) : null}
      <EditorBody editor={editor} />
      <RemoveWork editor={editor} />
    </div>
  )
}

function EditorBody({ editor }: { editor: Editor }) {
  const { portfolio, items } = editor
  if (portfolio.isPending) return <LoadingBlock className="portfolio-page__grid" bars={[220, 220]} />
  if (!items) return <EditorError portfolio={portfolio} />
  return (
    <>
      <section className="portfolio-page__section">
        <h2>Новая работа</h2>
        <AddWorkForm
          personnelId={editor.personnelId}
          locked={editor.locked}
          run={editor.run}
          onAdded={editor.refresh}
        />
      </section>
      <WorksSection editor={editor} items={items} />
    </>
  )
}

function EditorError({ portfolio }: { portfolio: Editor['portfolio'] }) {
  const message = portfolio.isSuccess
    ? 'Сервер вернул непонятный ответ'
    : failureText(portfolioFailure(portfolio.error))
  return <RetryBlock className="portfolio-page__status" message={message} onRetry={() => void portfolio.refetch()} />
}

function WorksSection({ editor, items }: { editor: Editor; items: PortfolioItem[] }) {
  return (
    <section className="portfolio-page__section">
      <h2>Работы</h2>
      {editor.actionError ? <ErrorMessage>{editor.actionError}</ErrorMessage> : null}
      {items.length === 0 ? (
        <EmptyState title="Пока нет работ" text="Добавьте фото JPEG или PNG." />
      ) : (
        <div className="portfolio-page__grid" aria-busy={editor.locked || undefined}>
          {items.map((item, index) => (
            <EditorCard key={item.id} editor={editor} item={item} index={index} total={items.length} />
          ))}
        </div>
      )}
    </section>
  )
}

type EditorCardProps = { editor: Editor; item: PortfolioItem; index: number; total: number }

function EditorCard({ editor, item, index, total }: EditorCardProps) {
  return (
    <WorkCard
      item={item}
      index={index}
      total={total}
      personnelId={editor.personnelId}
      locked={editor.locked}
      onMove={(position) => void editor.move(item, position)}
      onDelete={() => editor.askDelete(item)}
      onChanged={editor.refresh}
      run={editor.run}
    />
  )
}

function RemoveWork({ editor }: { editor: Editor }) {
  if (!editor.removing) return null
  async function onDeleted() {
    editor.setRemoving(null)
    await editor.refresh()
  }
  return (
    <DeleteWorkDialog
      personnelId={editor.personnelId}
      item={editor.removing}
      onClose={() => editor.setRemoving(null)}
      onDeleted={onDeleted}
    />
  )
}
