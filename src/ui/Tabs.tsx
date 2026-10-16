import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

type Tab = {
  id: string
  label: string
  content: ReactNode
}

type TabsProps = {
  label: string
  tabs: readonly Tab[]
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
}

const KEY_STEPS: Record<string, (index: number, last: number) => number> = {
  ArrowRight: (index, last) => (index === last ? 0 : index + 1),
  ArrowLeft: (index, last) => (index === 0 ? last : index - 1),
  Home: () => 0,
  End: (_index, last) => last,
}

export function Tabs({ label, tabs, value, defaultValue, onValueChange }: TabsProps) {
  const baseId = useId()
  const selection = useTabSelection(tabs, value, defaultValue, onValueChange)
  if (tabs.length === 0) return null
  return (
    <div className="tabs">
      <TabList label={label} baseId={baseId} tabs={tabs} selection={selection} />
      {tabs.map((tab) => (
        <TabPanel key={tab.id} baseId={baseId} tab={tab} selected={tab.id === selection.current} />
      ))}
    </div>
  )
}

type TabListProps = {
  label: string
  baseId: string
  tabs: readonly Tab[]
  selection: ReturnType<typeof useTabSelection>
}

function TabList({ label, baseId, tabs, selection }: TabListProps) {
  const { current, select, onKeyDown, refs } = selection
  return (
    <div role="tablist" aria-label={label} aria-orientation="horizontal" className="tabs__list">
      {tabs.map((tab, index) => (
        <TabButton
          key={tab.id}
          baseId={baseId}
          tab={tab}
          selected={tab.id === current}
          buttonRef={(node) => {
            refs.current[index] = node
          }}
          onSelect={() => select(tab.id)}
          onKeyDown={(event) => onKeyDown(event, index)}
        />
      ))}
    </div>
  )
}

function useTabSelection(
  tabs: readonly Tab[],
  value: string | undefined,
  defaultValue: string | undefined,
  onValueChange: ((id: string) => void) | undefined,
) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? tabs[0]?.id ?? '')
  function select(id: string) {
    if (value === undefined) setUncontrolled(id)
    onValueChange?.(id)
  }
  const { refs, onKeyDown } = useArrowKeys(tabs, select)
  return { current: value ?? uncontrolled, select, onKeyDown, refs }
}

/** Arrow keys / Home / End move the selection and the focus (roving tabindex). */
function useArrowKeys(tabs: readonly Tab[], select: (id: string) => void) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = KEY_STEPS[event.key]
    if (event.altKey || event.metaKey || event.ctrlKey || !step) return
    event.preventDefault()
    const next = step(index, tabs.length - 1)
    const tab = tabs[next]
    if (!tab) return
    select(tab.id)
    refs.current[next]?.focus()
  }
  return { refs, onKeyDown }
}

type TabButtonProps = {
  baseId: string
  tab: Tab
  selected: boolean
  buttonRef: (node: HTMLButtonElement | null) => void
  onSelect: () => void
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}

function TabButton({ baseId, tab, selected, buttonRef, onSelect, onKeyDown }: TabButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      role="tab"
      id={`${baseId}-tab-${tab.id}`}
      className={selected ? 'tabs__tab tabs__tab--selected' : 'tabs__tab'}
      aria-selected={selected}
      aria-controls={`${baseId}-panel-${tab.id}`}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKeyDown}
    >
      {tab.label}
    </button>
  )
}

function TabPanel({ baseId, tab, selected }: { baseId: string; tab: Tab; selected: boolean }) {
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${tab.id}`}
      className="tabs__panel"
      aria-labelledby={`${baseId}-tab-${tab.id}`}
      hidden={!selected}
      tabIndex={selected ? 0 : -1}
    >
      {selected ? tab.content : null}
    </div>
  )
}
