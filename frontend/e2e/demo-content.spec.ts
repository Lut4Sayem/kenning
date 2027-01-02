import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import * as Y from 'yjs'
import { extractBoardText } from '../src/board/extractBoardText'
import { board, person, post } from './boards'
import { write } from './writing'

// Makes the live demo's sample pages, not a test: run on purpose with `SHOTS=1 npx playwright test demo-content` (skipped
// by the default run, grepInvert @shots). Needs the local app + collaboration service. Everything is typed for real, so
// the stored state is exactly what the editor and the boards write. DemoService copies it for every visitor.
test.setTimeout(180_000)

const OUT = '../src/main/resources/demo/pages.json'

interface Sample { title: string; color: string; tags: string[]; parent: number | null; lines?: string[]; mermaid?: string[] }

const SAMPLES: Sample[] = [
  { title: 'Start here', color: 'yellow', tags: [], parent: null, lines: [
    'Welcome to Kenning. This workspace is yours alone, so change anything you like.', '',
    '## Try these first', '',
    '[] Open this page in a second browser tab and type in both: the edits meet live', '',
    'Open the System architecture board and draw on it', '',
    'Press Ctrl+K and search for "bus", or in Bangla for "বাস"', '',
    'Type / on an empty line to add a heading, a table or a board', '', '',
    '> The sample pages belong to a made-up thesis group that tracks campus buses.',
  ] },
  { title: 'System architecture', color: 'blue', tags: ['design'], parent: null, mermaid: [
    'flowchart LR',
    '  Bus[Bus app] -->|GPS| API[API]',
    '  Student[Student app] -->|ETA| API',
    '  API --> DB[Database]',
    '  API --> Map[Live map]',
  ] },
  { title: 'API design notes', color: 'green', tags: ['spring', 'api'], parent: null, lines: [
    'The tracker app talks to one REST API. Each endpoint does one thing and returns JSON.', '',
    '## Endpoints', '',
    '- GET /api/buses returns every bus with its last known position', '',
    'POST /api/positions takes a GPS fix from a bus every 10 seconds', '',
    'GET /api/routes/{id}/eta returns arrival times for each stop', '', '',
    '## Open questions', '',
    '[] Rate-limit position updates per device', '',
    'Decide how long to keep raw GPS history', '', '',
    '> Keep one endpoint per action. It keeps the client simple.',
  ] },
  { title: 'Weekly sync', color: 'purple', tags: ['meeting'], parent: null, lines: [
    'Attendees: Ayesha, Rafi, Nadia', '',
    '- Demo the live map to the supervisor on Thursday', '',
    'Rafi finishes the ETA endpoint', '',
    'Nadia writes up the survey results',
  ] },
  { title: 'Survey results', color: 'purple', tags: ['research'], parent: 3, lines: [
    'We asked 48 students how they wait for the campus bus.', '',
    '- 39 want to see the bus on a map', '',
    '31 have missed a class because of a late bus', '',
    '12 already share bus times in a group chat',
  ] },
  { title: 'সাক্ষাৎকারের সারাংশ', color: 'red', tags: ['research'], parent: null, lines: [ // "Interview summary"
    'বাস চালক ও শিক্ষার্থীদের সাথে পাঁচটি সাক্ষাৎকার নেওয়া হয়েছে।', '',
    '- বেশিরভাগ শিক্ষার্থী বাসের সঠিক সময় জানতে চায়', '',
    'চালকেরা ফোনে অ্যাপ চালাতে রাজি',
  ] },
]

/** One line per block. Enough for search until the first edit, when the collaboration service stores its own text. */
const lines = (node: Y.XmlFragment | Y.XmlElement): string[] => node.toArray().flatMap((c) =>
  c instanceof Y.XmlText ? [(c.toDelta() as { insert: unknown }[]).map((d) => (typeof d.insert === 'string' ? d.insert : '')).join('')] : c instanceof Y.XmlElement ? lines(c) : [])

test('demo pages @shots', async ({ browser }) => {
  const me = await person(browser, 'Guest')
  const call = (url: string, data?: unknown) => post(me.page.request, me.context, url, data)
  const team = await call('/api/teams', { teamName: 'Thesis group', teamDescription: '' })
  const space = await call(`/api/teams/${team.id}/spaces`, { name: 'Bus tracker', description: '' })
  const { page } = me
  const out = []
  for (const s of SAMPLES) {
    const node = await call(`/api/spaces/${space.id}/nodes`, { title: s.title, type: s.mermaid ? 'BOARD' : undefined })
    if (s.mermaid) {
      await page.goto(`/app/b/${node.id}`)
      await expect(board(page)).toHaveAttribute('data-ready', 'true')
      await page.getByRole('button', { name: 'Mermaid', exact: true }).click()
      await page.getByRole('textbox').fill(s.mermaid.join('\n'))
      await page.getByRole('button', { name: 'Insert' }).click()
      await expect(board(page)).toHaveAttribute('data-live', /rectangle/)
    } else {
      await page.goto(`/app/p/${node.id}`)
      await write(page, s.lines!)
      await expect(page.locator('header [role="status"]')).toHaveText(/Saved/, { timeout: 20_000 })
    }
    await page.waitForTimeout(3000) // the last store comes up to 2 s after the last edit
    const { state } = await (await page.request.get(`/api/nodes/${node.id}/content`)).json()
    const doc = new Y.Doc()
    Y.applyUpdate(doc, Buffer.from(state, 'base64'))
    const text = s.mermaid ? extractBoardText([...doc.getMap('elements').values()]) : lines(doc.getXmlFragment('document-store')).filter((l) => l.trim()).join('\n')
    expect(text.length).toBeGreaterThan(20)
    out.push({ title: s.title, board: !!s.mermaid, parent: s.parent, color: s.color, tags: s.tags, state, text })
  }
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
})
