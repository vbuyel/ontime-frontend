/** The API's fixed-plan refusals, in the words of the screen. */

export function plural(n: number, one: string, few: string, many: string): string {
  const tens = n % 100
  const units = n % 10
  if (tens >= 11 && tens <= 14) return many
  if (units === 1) return one
  if (units >= 2 && units <= 4) return few
  return many
}

const PAGE = '«Подписка и выплаты»'

const fixed: Record<string, string> = {
  'Choose a plan on the billing page first': `Сначала выберите тариф на странице ${PAGE}.`,
  'The plan cannot be smaller than the masters and services in use':
    'Тариф не может быть меньше числа мастеров и услуг, которые уже есть.',
  'The plan can be changed once a month': 'Тариф можно менять раз в месяц.',
}

const full = /^The plan allows (\d+) (masters|services); change the plan on the billing page$/

/** Russian text for a plan refusal, or null when *detail* is something else. */
export function planErrorText(detail: string): string | null {
  const known = fixed[detail]
  if (known) return known
  const match = full.exec(detail)
  if (!match) return null
  const n = Number(match[1])
  const what =
    match[2] === 'masters' ? plural(n, 'мастера', 'мастеров', 'мастеров') : plural(n, 'услугу', 'услуги', 'услуг')
  return `Тариф позволяет ${n} ${what}. Измените тариф на странице ${PAGE}.`
}
