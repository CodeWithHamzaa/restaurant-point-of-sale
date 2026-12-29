import { useEffect, useRef, useState } from 'react'
import { fromBase64 } from '../../core/raster'
import type { PaperImage } from '../../core/types'
import { pictureDots } from './pictureDots'

function Drawn({ picture }: { picture: PaperImage }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { bytesWide, height, bits } = picture
  useEffect(() => {
    const context = ref.current?.getContext('2d')
    if (!context) return
    context.fillStyle = '#fff'
    context.fillRect(0, 0, bytesWide * 8, height)
    context.fillStyle = '#000'
    fromBase64(bits).forEach((byte, i) => {
      for (let bit = 0; bit < 8; bit++) if (byte & (0x80 >> bit)) context.fillRect((i % bytesWide) * 8 + bit, Math.floor(i / bytesWide), 1, 1)
    })
  }, [bytesWide, height, bits])
  return <canvas ref={ref} role="img" aria-label="The picture as it prints" width={bytesWide * 8} height={height} />
}

/** Any photo or logo. What shows here is exactly what the printer gets: a few black dots on white, so it stays faint. */
export function PictureField({ picture, save }: { picture: PaperImage | null; save: (picture: PaperImage | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [unreadable, setUnreadable] = useState(false)
  const take = async (file: File | undefined) => {
    if (!file) return
    try {
      const dots = await pictureDots(file)
      setUnreadable(false)
      save(dots)
    } catch {
      setUnreadable(true)
    }
  }
  return (
    <>
      <div className="field-picture">
        {picture && <Drawn picture={picture} />}
        <input
          ref={input}
          hidden
          type="file"
          accept="image/*"
          onChange={(event) => {
            void take(event.target.files?.[0])
            // The same file can be chosen again after a change to it.
            event.target.value = ''
          }}
        />
        <button type="button" className="key" onClick={() => input.current?.click()}>
          {picture ? 'Change picture' : 'Choose a picture'}
        </button>
        {picture && (
          <button type="button" className="key" onClick={() => save(null)}>
            Remove picture
          </button>
        )}
      </div>
      {unreadable && (
        <p className="problem" role="alert">
          This picture cannot be opened. Use a JPG or PNG file.
        </p>
      )}
    </>
  )
}
