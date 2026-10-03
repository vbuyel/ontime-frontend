type ScreenProps = {
  title: string
}

export function Screen({ title }: ScreenProps) {
  return <h1>{title}</h1>
}
