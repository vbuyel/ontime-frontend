import { Skeleton } from '@/ui/Skeleton.tsx'

/** A placeholder bar: its height, or its height and width. */
export type Bar = number | { height: number; width: string }

type LoadingBlockProps = {
  bars: readonly Bar[]
  className?: string
}

/** Placeholder bars announced to screen readers as loading. */
export function LoadingBlock({ bars, className }: LoadingBlockProps) {
  return (
    <div className={className} aria-busy="true" aria-label="Загружаем">
      {bars.map((bar, index) =>
        typeof bar === 'number' ? <Skeleton key={index} height={bar} /> : <Skeleton key={index} {...bar} />,
      )}
    </div>
  )
}
