const pad = (n: number) => String(n).padStart(2, '0')

export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const timeOf = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

export function join(day: string, time: string) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  const [h, min] = time.split(':').map(Number) as [number, number]
  return new Date(y, m - 1, d, h, min)
}

export function dayChoices(from: Date, picked: string | null, count = 90) {
  const word = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  const days = Array.from({ length: count }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i))
  if (picked && !days.some((d) => dayOf(d) === picked)) days.unshift(join(picked, '00:00'))
  return days.map((d) => ({ value: dayOf(d), label: dayOf(d) === dayOf(from) ? 'Today' : word.format(d) }))
}
