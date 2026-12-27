import { rupees } from '../../core/money'
import type { CounterKey } from '../../core/keys'
import type { MenuItem } from '../../core/types'

export function ItemKeys({ items, press }: { items: readonly MenuItem[]; press: (key: CounterKey) => void }) {
  if (items.length === 0) {
    return <p className="keys-empty">Every item is hidden. Show an item in Settings to start selling.</p>
  }
  return (
    <div className="keys" role="group" aria-label="Items" data-many={items.length > 12 || undefined}>
      {items.map((item) => (
        <button key={item.id} type="button" className="item-key" aria-label={`Add ${item.name}, ${rupees(item.price)}`} onClick={() => press({ type: 'item', item })}>
          <span className="item-key-face">
            {item.key !== '' && <span className="item-key-letter">{item.key}</span>}
            <span className="item-key-name" data-long={item.name.length > 16 || undefined}>
              {item.name}
            </span>
            <span className="item-key-price">{item.price.toLocaleString('en-US')}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
