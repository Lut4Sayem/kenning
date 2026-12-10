// Decorative right half of login, register and join (Stitch 1): a dark panel with the product pitch, a small board
// preview built in HTML/CSS and three feature cards. aria-hidden and never focusable; shown from 1024px up.
import mark from '../assets/brand/kenning-mark-cobalt.svg'
import Icon from '../ui/Icon'
import s from './AuthStage.module.css'

const FEATURES = [
  { icon: 'presentation', tone: s.accent, title: 'Infinite whiteboards', text: 'Sketch freehand, drop sticky notes and map systems on an endless canvas.' },
  { icon: 'book', tone: s.link, title: 'Connected notebooks', text: 'Organise nested pages, tags and history next to your boards.' },
  { icon: 'users', tone: s.link, title: 'Live multiplayer', text: 'Draw, write and review together with live cursors and comments.' },
] as const

export default function AuthStage() {
  return (
    <aside className={s.stage} data-theme="dark" aria-hidden="true" data-auth-stage>
      <div className={s.top}>
        <span className={s.brand}><img src={mark} alt="" width={24} height={24} />KENNING WORKSPACE</span>
        <span className={s.live}><span className={s.liveDot} />Live docs + infinite boards</span>
      </div>

      <div className={s.middle}>
        <div className={s.pitch}>
          <p className={s.headline}>Write in notebooks. Draw on infinite boards.</p>
          <p className={s.lead}>Draft specs in nested pages, then sketch architecture, stickies and flows together on an endless multiplayer canvas.</p>
        </div>

        <div className={s.board}>
          <div className={s.boardBar}>
            <span className={s.boardName}><Icon name="presentation" size={18} className={s.accent} />Sprint board</span>
            <span className={s.zoom}>100%</span>
          </div>
          <div className={s.canvas}>
            <div className={s.note}>
              <span className={s.noteHead}><span className={s.kind}><Icon name="file" size={14} />NOTEBOOK</span><span className={s.pill}>Published</span></span>
              <span className={s.noteTitle}>API design notes</span>
              <span className={s.noteText}>Session auth, one endpoint per action.</span>
              <span className={s.pinned}><Icon name="arrow-right" size={14} />Pinned to board</span>
            </div>
            <div className={s.side}>
              <div className={s.nodes}>
                <span className={`${s.node} ${s.nodeLink}`}>Editor<Icon name="zap" size={14} /></span>
                <span className={`${s.node} ${s.nodeAccent}`}>Live sync<Icon name="users" size={14} /></span>
              </div>
              <div className={s.sticky}>
                <span className={s.stickyHead}>STICKY NOTE<Icon name="sticky" size={14} /></span>
                <span className={s.noteText}>Check the demo flow before Friday.</span>
              </div>
              <span className={`${s.cursor} ${s.cursorA}`}><Icon name="pointer" size={16} filled /><span>Ayesha</span></span>
              <span className={`${s.cursor} ${s.cursorB}`}><Icon name="pointer" size={16} filled /><span>Rafi</span></span>
            </div>
            <div className={s.tools}>
              {(['pointer', 'hand', 'edit', 'sticky', 'rectangle', 'text'] as const).map((n) => (
                <span key={n} className={n === 'edit' ? s.toolOn : s.tool}><Icon name={n} size={16} /></span>
              ))}
            </div>
          </div>
        </div>

        <div className={s.features}>
          {FEATURES.map((f) => (
            <div key={f.title} className={s.feature}>
              <Icon name={f.icon} size={20} className={f.tone} />
              <span className={s.featureTitle}>{f.title}</span>
              <span className={s.featureText}>{f.text}</span>
            </div>
          ))}
        </div>
      </div>

      <p className={s.foot}>Built for student project teams working in sync.</p>
    </aside>
  )
}
