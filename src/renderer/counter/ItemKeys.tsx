import type { CounterKey } from '../../core/keys'
import { amount, rupees } from '../../core/money'
import type { MenuItem } from '../../core/types'
import { FoodPicture } from '../pictures/FoodPicture'

export function ItemKeys({ items, press }: { items: readonly MenuItem[]; press: (key: CounterKey) => void }) {
  if (items.length === 0) {
    return <p className="items-empty">Every item is hidden. Show an item in Settings to start selling.</p>
  }
  return (
    <div className="items" role="group" aria-label="Items" data-many={items.length > 12 || undefined}>
      {items.map((item) => (
        <button key={item.id} type="button" className="item" aria-label={`Add ${item.name}, ${rupees(item.price)}`} onClick={() => press({ type: 'item', item })}>
          <span className="item-face">
            <FoodPicture itemId={item.id} />
            <span className="item-name" data-long={item.name.length > 16 || undefined}>
              {item.name}
            </span>
            <span className="item-price">{amount(item.price)}</span>
            {item.key !== '' && <kbd className="item-key">{item.key}</kbd>}
          </span>
        </button>
      ))}
    </div>
  )
}
