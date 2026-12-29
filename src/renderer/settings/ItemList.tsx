import { useState } from 'react'
import { amount } from '../../core/money'
import type { CounterApi, MenuItem } from '../../core/types'
import { newItemId } from '../../core/validate'
import { Dialog } from '../Dialog'
import { messageOf } from '../counter/session'
import { FoodPicture } from '../pictures/FoodPicture'

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

interface ItemFormProps {
  /** null adds a new item. */
  item: MenuItem | null
  items: readonly MenuItem[]
  save: (item: MenuItem) => Promise<void>
  close: () => void
}

function ItemForm({ item, items, save, close }: ItemFormProps) {
  const [name, setName] = useState(item?.name ?? '')
  const [price, setPrice] = useState(item ? String(item.price) : '')
  const [key, setKey] = useState(item?.key ?? '')
  const [station, setStation] = useState(item?.station ?? '')
  const [error, setError] = useState<string | null>(null)
  const stations = [...new Set(items.map((other) => other.station))].filter((name) => name !== '')
  const taken = new Set(items.filter((other) => other.id !== item?.id && !other.hidden).map((other) => other.key))
  const submit = async () => {
    const digits = price.replace(/[\s,]/g, '')
    try {
      await save({
        id: item?.id ?? newItemId(name, items),
        name,
        price: /^\d+$/.test(digits) ? Number(digits) : Number.NaN,
        key,
        hidden: item?.hidden ?? false,
        position: item?.position ?? Math.max(-1, ...items.map((other) => other.position)) + 1,
        station,
      })
      close()
    } catch (problem) {
      setError(messageOf(problem))
    }
  }
  return (
    <Dialog title={item ? `Edit ${item.name}` : 'Add an item'} onClose={close}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div className="field">
          <label htmlFor="item-name">Name</label>
          <input id="item-name" autoFocus autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="item-price">Price in rupees</label>
          <input id="item-price" inputMode="numeric" autoComplete="off" value={price} onChange={(event) => setPrice(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="item-key">Keyboard letter</label>
          <select id="item-key" value={key} onChange={(event) => setKey(event.target.value)}>
            <option value="">None, mouse only</option>
            {LETTERS.filter((letter) => !taken.has(letter) || letter === key).map((letter) => (
              <option key={letter}>{letter}</option>
            ))}
          </select>
          <p className="field-help">Letters used by other items are left out.</p>
        </div>
        <div className="field">
          <label htmlFor="item-station">Kitchen counter</label>
          <input id="item-station" list="stations" autoComplete="off" value={station} onChange={(event) => setStation(event.target.value)} />
          <datalist id="stations">
            {stations.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <p className="field-help">Each counter in an order gets its own slip. Leave it empty if the item needs no slip of its own.</p>
        </div>
        {item && <p className="field-help">Old sales keep their old name and price.</p>}
        {error !== null && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-do">
          <button type="button" className="key" onClick={close}>
            Close
          </button>
          <button type="submit" className="strong">
            {item ? 'Save item' : 'Add item'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export function ItemList({ api, items, onItems }: { api: CounterApi; items: readonly MenuItem[]; onItems: (items: MenuItem[]) => void }) {
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const save = async (item: MenuItem) => {
    onItems(await api.saveItem(item))
    setError(null)
  }
  return (
    <section className="panel" aria-label="Items">
      <div className="panel-top">
        <h2 className="panel-title">Items</h2>
        <button type="button" className="key panel-add" onClick={() => setEditing('new')}>
          Add an item
        </button>
      </div>
      {error !== null && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <div className="table-box">
        <table className="table">
          <thead>
            <tr>
              <th colSpan={2}>Item</th>
              <th>Kitchen counter</th>
              <th>Letter</th>
              <th className="num">Price</th>
              <th>
                <span className="sr-only">Change</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} data-hidden={item.hidden || undefined}>
                <td className="pic">
                  <FoodPicture itemId={item.id} />
                </td>
                <th scope="row">
                  {item.name} {item.hidden && <span className="tag">Hidden</span>}
                </th>
                <td className="table-station">{item.station || 'Any'}</td>
                <td>{item.key !== '' && <kbd>{item.key}</kbd>}</td>
                <td className="num">
                  <strong>{amount(item.price)}</strong>
                </td>
                <td className="table-do">
                  <button type="button" className="key" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="key"
                    aria-label={`${item.hidden ? 'Show' : 'Hide'} ${item.name}`}
                    onClick={() => save({ ...item, hidden: !item.hidden }).catch((problem: unknown) => setError(messageOf(problem)))}
                  >
                    {item.hidden ? 'Show' : 'Hide'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing !== null && <ItemForm item={editing === 'new' ? null : editing} items={items} save={save} close={() => setEditing(null)} />}
    </section>
  )
}
