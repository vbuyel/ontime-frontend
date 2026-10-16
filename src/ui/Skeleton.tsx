type SkeletonProps = {
  width?: number | string
  height?: number
}

export function Skeleton({ width = '100%', height = 16 }: SkeletonProps) {
  return (
    <span
      className="skeleton"
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: `${height}px`,
      }}
      aria-hidden="true"
    />
  )
}
