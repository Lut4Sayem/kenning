// Boards embedded in a page (the `board` block): Spring keeps their titles with the page so search finds them.
import * as Y from 'yjs'

/** Board ids of the page's board blocks, each once, in document order. */
export function boardIdsIn(fragment: Y.XmlFragment): string[] {
  const ids = new Set<string>()
  const walker = fragment.createTreeWalker((n) => n instanceof Y.XmlElement && n.nodeName === 'board')
  for (const el of walker) {
    const id = (el as Y.XmlElement).getAttribute('boardId')
    if (typeof id === 'string' && id) ids.add(id)
  }
  return [...ids]
}
