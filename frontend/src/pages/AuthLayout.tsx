import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { api } from '../api/client'
import mark from '../assets/brand/kenning-mark-cobalt.svg'
import Icon, { type IconName } from '../ui/Icon'
import AuthStage from './AuthStage'
import s from './AuthLayout.module.css'

export function AuthLayout({ title, subtitle, alt, lead, children }: { title: string; subtitle?: string; alt?: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <div className={s.split}>
      <div className={s.left}>
        <header className={s.top}>
          <span className={s.brand}><img className={s.logo} src={mark} alt="" width={32} height={32} />Kenning</span>
          {alt && <p className={s.alt}>{alt}</p>}
        </header>
        <main className={s.formcol}>
          {lead}
          <div className={s.heading}>
            <h1 className={s.title}>{title}</h1>
            {subtitle && <p className={s.sub}>{subtitle}</p>}
          </div>
          {children}
        </main>
        <footer className={s.foot}>
          <span>&copy; {new Date().getFullYear()} Kenning</span>
          <a href="https://github.com/Lut4Sayem/kenning" target="_blank" rel="noopener noreferrer">
            Source on GitHub
          </a>
        </footer>
      </div>
      <AuthStage />
    </div>
  )
}

type FieldProps = { label: string; error?: ReactNode; id: string; eye?: ReactNode; icon?: IconName } & InputHTMLAttributes<HTMLInputElement>

export function Field({ label, error, id, eye, icon, ...props }: FieldProps) {
  return (
    <div className={s.field}>
      <label htmlFor={id} className={s.label}>{label}</label>
      <div className={s.control}>
        {icon && <Icon name={icon} size={18} className={s.lead} />}
        <input id={id} className={s.input + (eye ? ' ' + s.hasEye : '') + (icon ? ' ' + s.hasIcon : '')} aria-invalid={!!error} aria-describedby={error ? id + '-error' : undefined} {...props} />
        {eye}
      </div>
      {error && <div id={id + '-error'} role="alert" className={s.fieldError}>{error}</div>}
    </div>
  )
}

export function PasswordField(props: { label: string; error?: string; id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [shown, setShown] = useState(false)
  const { onChange, ...rest } = props
  const eye = (
    <button type="button" className={s.eye} onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? 'Hide password' : 'Show password'}>
      <Icon name={shown ? 'eye-off' : 'eye'} size={18} />
    </button>
  )
  return <Field {...rest} icon="lock" eye={eye} type={shown ? 'text' : 'password'} onChange={(e) => onChange(e.target.value)} />
}

export function FormError({ message }: { message: string }) {
  return message ? <div role="alert" className={s.formError}>{message}</div> : null
}

export function SubmitButton({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return <button type="submit" className={s.submit} disabled={busy}>{busy ? busyLabel : label}{!busy && <Icon name="arrow-right" size={18} />}</button>
}

/**
 * The ways in without a password, each only when the server offers it. Google is a plain link: the login leaves the app
 * and comes back to `next`. The demo button shows where the page passes `onDemo`.
 */
export function OtherWays({ next, google = true, onDemo, busy }: { next: string; google?: boolean; onDemo?: () => void; busy?: boolean }) {
  const [on, setOn] = useState({ google: false, demo: false })
  useEffect(() => {
    api<{ google: boolean; demo: boolean }>('/api/auth/providers', { redirectOn401: false }).then((p) => setOn({ google: p?.google === true, demo: p?.demo === true }), () => {})
  }, [])
  const showGoogle = google && on.google
  const showDemo = !!onDemo && on.demo
  if (!showGoogle && !showDemo) return null
  return (
    <div>
      <p className={s.or}><span>or</span></p>
      {showGoogle && <a className={s.google} href={'/api/auth/google?next=' + encodeURIComponent(next)}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        Continue with Google
      </a>}
      {showDemo && <button type="button" className={s.google} disabled={busy} onClick={onDemo}>{busy ? 'Opening the demo…' : 'Try the demo, no account needed'}</button>}
    </div>
  )
}
