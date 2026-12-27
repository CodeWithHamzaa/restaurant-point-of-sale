import { DRAWINGS, PaperBag } from './drawings'

/** Photos in the photos folder, by item id. One found here replaces the drawing. */
const PHOTOS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./photos/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [
    path.replace(/^.*\/|\.\w+$/g, ''),
    url,
  ]),
)

/** The item's photo, or its drawing, or a paper bag for an item that has neither. The button already says the name. */
export function FoodPicture({ itemId }: { itemId: string }) {
  const photo = PHOTOS[itemId]
  if (photo !== undefined) return <img className="food" src={photo} alt="" draggable={false} />
  const Drawing = DRAWINGS[itemId] ?? PaperBag
  return (
    <svg className="food" viewBox="16 0 168 148" aria-hidden="true">
      <ellipse cx="100" cy="139" rx="76" ry="6" fill="#1b1d1f" opacity="0.1" />
      <Drawing />
    </svg>
  )
}
