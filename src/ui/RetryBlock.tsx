import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

type RetryBlockProps = {
  message: string
  onRetry: () => void
  /** The page's list wrapper; without it the two parts render inline. */
  className?: string
}

/** A load error with a "try again" button. */
export function RetryBlock({ message, onRetry, className }: RetryBlockProps) {
  const parts = (
    <>
      <ErrorMessage>{message}</ErrorMessage>
      <Button variant="normal" onClick={onRetry}>
        Повторить
      </Button>
    </>
  )
  return className ? <div className={className}>{parts}</div> : parts
}
