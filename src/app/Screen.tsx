import { BookingStatus } from '@/ui/Status.tsx'
import { Button } from '@/ui/Button.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import './screen.css'

type ScreenProps = {
  title: string
  showFoundation?: boolean
}

export function Screen({ title, showFoundation = false }: ScreenProps) {
  return (
    <div className="screen">
      <h1>{title}</h1>
      {showFoundation ? (
        <div className="screen__sample">
          <ListCard>
            <BookingStatus code="confirmed" />
          </ListCard>
          <Button variant="primary">Продолжить</Button>
        </div>
      ) : null}
    </div>
  )
}
