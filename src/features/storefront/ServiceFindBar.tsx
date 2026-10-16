import { useId } from 'react'
import { FilterPanel } from '@/features/storefront/find/FilterPanel.tsx'
import { useFilterDraft } from '@/features/storefront/find/useFilterDraft.ts'
import {
  emptyAddressFilter,
  filterIsActive,
  type AddressFilter,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import '@/features/storefront/storefront.css'

export type ServiceFindFilters = {
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
  city: string
  street: string
  building: string
}

type ServiceFindBarProps = {
  query: string
  onQuery: (value: string) => void
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
  /** Apply all filter values in one call so URL/`setSearchParams` updates are not lost. */
  onApply: (filters: ServiceFindFilters) => void
  /** Show city / street / building fields (catalog). */
  addressFilters?: boolean
  /** Offer the “nearest” sort, which asks the browser for the user's location (catalog). */
  nearbySort?: boolean
  city?: string
  street?: string
  building?: string
  className?: string
}

type SearchRowProps = {
  props: ServiceFindBarProps
  active: boolean
  open: boolean
  onOpen: () => void
}

function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="field service-find__field">
      <label className="field__label" htmlFor={id}>
        Поиск по названию
      </label>
      <input
        id={id}
        className="field__control"
        type="search"
        value={value}
        autoComplete="off"
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function FilterButton({ active, open, onOpen }: Omit<SearchRowProps, 'props'>) {
  return (
    <Button
      type="button"
      variant={active ? 'primary' : 'normal'}
      className="service-find__filter-btn"
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      Фильтр
    </Button>
  )
}

function SearchRow({ props, ...button }: SearchRowProps) {
  const className = ['service-find__row', props.className].filter(Boolean).join(' ')
  return (
    <form
      className={className}
      role="search"
      aria-label="Поиск и фильтры услуг"
      onSubmit={(event) => event.preventDefault()}
    >
      <SearchInput value={props.query} onChange={props.onQuery} />
      <FilterButton {...button} />
    </form>
  )
}

function addressOf({ city = '', street = '', building = '' }: ServiceFindBarProps): AddressFilter {
  return { city, street, building }
}

function useFindFilters(props: ServiceFindBarProps) {
  const { durationMax, priceMax, sort, onApply, addressFilters = false } = props
  const address = addressOf(props)
  const filters = useFilterDraft({ durationMax, priceMax, sort, address, addressFilters, onApply })
  const active = filterIsActive(durationMax, priceMax, sort, addressFilters ? address : emptyAddressFilter())
  return { filters, active }
}

export function ServiceFindBar(props: ServiceFindBarProps) {
  const { addressFilters = false, nearbySort = false } = props
  const { filters, active } = useFindFilters(props)
  return (
    <>
      <SearchRow props={props} active={active} onOpen={filters.openFilters} open={filters.open} />
      {filters.open ? (
        <Dialog title="Фильтр услуг" onClose={() => filters.setOpen(false)}>
          <FilterPanel
            draft={filters.draft}
            addressFilters={addressFilters}
            nearbySort={nearbySort}
            onReset={filters.resetFilters}
            onApply={filters.applyFilters}
          />
        </Dialog>
      ) : null}
    </>
  )
}
