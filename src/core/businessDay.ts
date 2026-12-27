const pad = (n: number) => String(n).padStart(2, '0')

function toDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function parts(day: string): [number, number, number] {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number)
  return [y, m, d]
}

/** The business day a moment belongs to, by the laptop's own clock. */
export function businessDayOf(at: number, dayStartMinutes: number): string {
  const date = new Date(at)
  const minutes = date.getHours() * 60 + date.getMinutes()
  // Compare clock times instead of subtracting hours, so a daylight saving change cannot shift a sale.
  const back = minutes < dayStartMinutes ? 1 : 0
  return toDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back, 12))
}

export function addDays(day: string, count: number): string {
  const [y, m, d] = parts(day)
  return toDay(new Date(y, m - 1, d + count, 12))
}

export function daysBetween(fromDay: string, toDayIncluded: string): string[] {
  const days: string[] = []
  for (let day = fromDay; day <= toDayIncluded; day = addDays(day, 1)) days.push(day)
  return days
}

export const monthOf = (day: string): string => day.slice(0, 7)

export function addMonths(month: string, count: number): string {
  const [y, m] = parts(month)
  return toDay(new Date(y, m - 1 + count, 1, 12)).slice(0, 7)
}

export function daysOfMonth(month: string): string[] {
  return daysBetween(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function monthLabel(month: string): string {
  const [y, m] = parts(month)
  return `${MONTHS[m - 1]} ${y}`
}

/** 'Mon 5 Jan 2026' */
export function dayLabel(day: string): string {
  const [y, m, d] = parts(day)
  return `${weekday(day)} ${d} ${MONTHS[m - 1]?.slice(0, 3)} ${y}`
}

export function weekday(day: string): string {
  const [y, m, d] = parts(day)
  return (WEEKDAYS[new Date(y, m - 1, d, 12).getDay()] ?? '').slice(0, 3)
}

/** '9:05 PM' */
export function timeLabel(at: number): string {
  const date = new Date(at)
  const h = date.getHours()
  return `${h % 12 || 12}:${pad(date.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`
}
