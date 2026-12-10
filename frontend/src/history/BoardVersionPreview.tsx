import { useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'
import { fromBase64 } from '../editor/base64'
import { ELEMENTS } from '../board/format'
import s from './History.module.css'

/** One board version as a picture: its saved state decoded to elements, drawn by Excalidraw's own SVG export. Loaded lazily. */
export default function BoardVersionPreview({ state }: { state: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    setFailed(false)
    void (async () => {
      const doc = new Y.Doc()
      Y.applyUpdate(doc, fromBase64(state))
      const elements = [...doc.getMap(ELEMENTS).values()].filter((e) => !(e as { isDeleted?: boolean }).isDeleted)
      doc.destroy()
      const { exportToSvg } = await import('@excalidraw/excalidraw')
      const svg = await exportToSvg({ elements: elements as never, appState: { exportBackground: true, exportWithDarkMode: false }, files: {} })
      if (live && box.current) box.current.replaceChildren(svg)
    })().catch(() => live && setFailed(true))
    return () => { live = false }
  }, [state])
  return (
    <div className={s.boardPreview} role="img" aria-label="Board as it was in this version">
      {failed ? <p role="alert">Could not draw this version.</p> : <div ref={box} />}
    </div>
  )
}
