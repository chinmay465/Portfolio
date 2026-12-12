import { useEffect, useRef, useState } from 'react'
import { EMAIL } from '../data/profile'

// A break opportunity after the @, so a narrow screen wraps there and not mid-word.
const [user, domain] = EMAIL.split('@')

/** The address as text and a copy button: mailto links fail silently for many people. */
export default function CopyEmail() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async () => {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(EMAIL)
      setState('copied')
    } catch {
      setState('failed')
    }
    timer.current = setTimeout(() => setState('idle'), 2500)
  }

  return (
    <div className="email">
      <a href={`mailto:${EMAIL}`}>
        {user}@<wbr />
        {domain}
      </a>
      <button type="button" onClick={copy}>
        {state === 'copied' ? 'Copied' : state === 'failed' ? "Couldn't copy" : 'Copy address'}
      </button>
      <span className="sr-only" role="status">
        {state === 'copied' ? 'Email address copied' : state === 'failed' ? "Couldn't copy. Select the address to copy it." : ''}
      </span>
    </div>
  )
}
