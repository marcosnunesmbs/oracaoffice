// Third-person HUD: a dot in the middle of the stage while the mouse is
// captured, the name of what it points at, and short hints (Esc/Tab release
// the mouse; F or walking stands up from a seat).
import { useEffect, useState } from 'react'
import { lock, useAim, useLocked, useSeated } from './aim'
import { useT } from './i18n'

const HINT_MS = 3500

export function Crosshair({ person }: { person: boolean }) {
  const { t } = useT()
  const locked = useLocked() && person
  const target = useAim()
  const sitting = useSeated() && person
  // "Esc releases the mouse" shows for a moment after each capture
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    if (!locked) return setFresh(false)
    setFresh(true)
    const left = HINT_MS - (performance.now() - lock.since)
    const timer = setTimeout(() => setFresh(false), Math.max(0, left))
    return () => clearTimeout(timer)
  }, [locked])
  // on a desktop, a hint on how to aim right after entering third person
  const [intro, setIntro] = useState(false)
  useEffect(() => {
    if (!person || !window.matchMedia?.('(pointer: fine)').matches) return setIntro(false)
    setIntro(true)
    const timer = setTimeout(() => setIntro(false), HINT_MS)
    return () => clearTimeout(timer)
  }, [person])
  if (!person) return null
  const hints = [
    locked && fresh ? t('aim.releaseHint') : !locked && intro ? t('aim.captureHint') : '',
    sitting ? t('aim.standHint') : '',
  ].filter(Boolean)
  return (
    <>
      {locked && (
        <div className="crosshair" aria-hidden="true">
          <span className={'crosshair-dot' + (target ? ' on' : '')} />
        </div>
      )}
      {locked && target && (
        <div className={'crosshair-label ' + target.kind} role="status" aria-label={t('aim.label')}>
          {target.label}
        </div>
      )}
      {hints.length > 0 && (
        <div className="crosshair-hints" role="note">
          {hints.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
      )}
    </>
  )
}
