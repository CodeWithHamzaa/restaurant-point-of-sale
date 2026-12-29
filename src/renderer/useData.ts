import { useEffect, useEffectEvent, useState } from 'react'
import { messageOf } from './counter/session'

/** Loads again whenever `key` changes. The old answer stays on screen until the new one arrives, so nothing flickers. */
export function useData<T>(key: string, load: () => Promise<T>): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null })
  const run = useEffectEvent(load)
  useEffect(() => {
    let wanted = true
    run().then(
      (data) => wanted && setState({ data, error: null }),
      (error: unknown) => wanted && setState({ data: null, error: messageOf(error) }),
    )
    return () => {
      wanted = false
    }
  }, [key])
  return state
}
