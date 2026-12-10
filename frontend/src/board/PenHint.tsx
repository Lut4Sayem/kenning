import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { useEffect, useState } from 'react'
import s from './Board.module.css'

export const PEN_HINT_KEY = 'kf.board.penHint'

/** Offered once, the first time a stylus touches the board: pen mode stops a resting palm from drawing. */
export default function PenHint({ api }: { api: ExcalidrawImperativeAPI }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    return api.onChange((_els, state) => {
      if (!state.penDetected || state.penMode) return
      try {
        if (localStorage.getItem(PEN_HINT_KEY)) return
        localStorage.setItem(PEN_HINT_KEY, '1')
      } catch {
        return // storage blocked: never nag on every stroke
      }
      setShown(true)
    })
  }, [api])
  if (!shown) return null
  return (
    <p role="status" className={s.penHint}>
      Using a pen?
      <button type="button" onClick={() => { api.updateScene({ appState: { penMode: true } }); setShown(false) }}>Turn on pen mode</button>
      <button type="button" aria-label="Dismiss" onClick={() => setShown(false)}>Not now</button>
    </p>
  )
}
