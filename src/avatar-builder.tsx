import { Suspense, use, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { MODEL_GROUPS, catalog, preset, recolor, swatches, type Avatar, type Model } from '../server/avatar'
import { build, disposePerson, loadPeople, variation } from './characters'
import { describeError, useT, type TKey } from './i18n'
import { BONES, animate, type Bones } from './motion'
import { saveAvatar, useAvatar } from './self'
import { escReleasesLock } from './aim'

const k = (key: string) => key as TKey

function Character({ avatar, rotating, angle }: { avatar: Avatar; rotating: boolean; angle: React.RefObject<number> }) {
  const makers = use(loadPeople([avatar.model]))
  const model = useMemo(() => build(makers, avatar), [makers, avatar])
  useEffect(() => () => disposePerson(model), [model])
  const bones = useMemo(
    () => Object.fromEntries(BONES.map(n => [n, model.getObjectByName(n)!])) as Bones,
    [model],
  )
  const spin = useRef<THREE.Group>(null!)
  const body = useRef({ sit: 0, low: 0, walk: 0 })
  useFrame((s, dt) => {
    const step = Math.min(dt, 0.1)
    if (rotating) angle.current += step * 0.55
    spin.current.rotation.y = angle.current
    animate(bones, body.current, 'chat', s.clock.elapsedTime, step, 7, null)
  })
  return <group ref={spin}><primitive object={model} /></group>
}

function Preview({ avatar }: { avatar: Avatar }) {
  const { t } = useT()
  const [mode, setMode] = useState<'front' | 'auto' | 'manual'>('front')
  const angle = useRef(0)
  const drag = useRef<{ id: number; x: number } | null>(null)
  const toggleRotation = () => {
    angle.current = 0
    setMode(mode === 'front' ? 'auto' : 'front')
  }
  return (
    <div className="builder-preview">
      <div
        className="builder-turntable"
        title={t('avatar.drag')}
        onPointerDown={e => {
          if (e.button !== 0 || !e.isPrimary || drag.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { id: e.pointerId, x: e.clientX }
          if (mode === 'auto') setMode('manual')
        }}
        onPointerMove={e => {
          const d = drag.current
          if (!d || d.id !== e.pointerId || d.x === e.clientX) return
          angle.current += (e.clientX - d.x) * 2 * Math.PI / e.currentTarget.clientWidth
          d.x = e.clientX
          if (mode !== 'manual') setMode('manual')
        }}
        onLostPointerCapture={e => {
          if (drag.current?.id === e.pointerId) drag.current = null
        }}
      >
        <Canvas aria-label={t('avatar.preview')} camera={{ position: [0, 1.05, 4], fov: 34 }} dpr={[1, 2]} onCreated={({ camera }) => camera.lookAt(0, 0.96, 0)}>
          <hemisphereLight intensity={1.7} args={['#ffffff', '#667788']} />
          <directionalLight position={[2, 4, 3]} intensity={1.5} />
          <Suspense fallback={null}>
            <Character avatar={avatar} rotating={mode === 'auto'} angle={angle} />
          </Suspense>
        </Canvas>
      </div>
      <button type="button" className="spin" onClick={toggleRotation}>
        {t(mode === 'front' ? 'avatar.rotate' : 'avatar.front')}
      </button>
    </div>
  )
}

export function AvatarBuilder({ onClose }: { onClose: () => void }) {
  const { t, lang } = useT()
  const { avatar: saved } = useAvatar()
  const [draft, setDraft] = useState<Avatar>(saved)
  // until the user touches something, follow the saved look (it may still be loading)
  const touched = useRef(false)
  useEffect(() => {
    if (!touched.current) setDraft(saved)
  }, [saved])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = useId()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => panel.current?.focus(), [])
  // Esc cancels wherever the focus is (a disabled Save button drops it to the page), and
  // stops there: the station and focus mode under the panel keep their own Esc.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || escReleasesLock()) return
      e.stopPropagation()
      closeRef.current()
    }
    window.addEventListener('keydown', esc, true)
    return () => window.removeEventListener('keydown', esc, true)
  }, [])

  const spec = catalog(draft.model)
  const drafts = useRef<Partial<Record<Model, Avatar>>>({})
  const change = (a: Avatar) => {
    touched.current = true
    drafts.current[a.model] = a
    setDraft(a)
  }
  const select = (model: Model) => {
    drafts.current[draft.model] = draft
    change(drafts.current[model] ?? preset(model))
  }
  const option = (key: string, value: string | number) => {
    const options = { ...draft.options, [key]: value }
    // The briefcase and a closed left fist occupy the same hand.
    if (draft.model === 'blazer' && ['left', 'both'].includes(String(options.grip))) {
      if (key === 'bag' && value === 'briefcase') options.grip = 'open'
      else options.bag = 'none'
    }
    change({ ...draft, options })
  }
  const color = (key: string, value: string) => {
    const next = { ...draft, colors: { ...draft.colors } }
    recolor(next, key, value)
    change(next)
  }
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await saveAvatar(draft)
      onClose()
    } catch (e) {
      setError(t('avatar.failed', { reason: describeError(lang, (e as Error).message) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="builder"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title}
      tabIndex={-1}
      ref={panel}
    >
      <header>
        <div>
          <h2 id={title}>{t('avatar.title')}</h2>
          <p>{t('avatar.intro')}</p>
        </div>
        <button className="icon" type="button" aria-label={t('avatar.cancel')} title={t('avatar.cancel')} onClick={onClose}>
          ×
        </button>
      </header>
      <div className="builder-body">
        <Preview avatar={draft} />
        <div className="builder-controls">
          <section>
            <label className="builder-row">
              <span>{t('avatar.model')}</span>
              <select value={draft.model} onChange={e => select(e.target.value as Model)}>
                {Object.entries(MODEL_GROUPS).map(([group, models]) => (
                  <optgroup key={group} label={t(k('avatar.group.' + group))}>
                    {models.map(m => <option key={m} value={m}>{t(k('avatar.model.' + m))}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="segmented">
              <button type="button" onClick={() => change(variation(draft.model))}>{t('avatar.random')}</button>
              <button type="button" onClick={() => change(preset(draft.model))}>{t('avatar.reset')}</button>
            </div>
          </section>
          <section>
            <h3>{t('avatar.body')}</h3>
            {Object.entries(spec.ranges).map(([key, [min, max]]) => (
              <label className="builder-row" key={key}>
                <span>{t(k('avatar.' + key))}</span>
                <span className="builder-slider">
                  <input type="range" min={min} max={max} step={0.01}
                    aria-label={t(k('avatar.' + key))} value={draft.options[key]}
                    onChange={e => option(key, Number(e.target.value))} />
                  <span>{Number(draft.options[key]).toFixed(2).replace('.', lang === 'en' ? '.' : ',')}{key === 'height' && ' m'}</span>
                </span>
              </label>
            ))}
          </section>
          <section>
            <h3>{t('avatar.clothes')}</h3>
            {Object.entries(spec.choices).map(([key, items]) => (
              <label className="builder-row" key={key}>
                <span>{t(k('avatar.' + key))}</span>
                <select value={draft.options[key]} onChange={e => option(key, e.target.value)}>
                  {items.map(value => <option key={value} value={value}>{t(k('avatar.value.' + value))}</option>)}
                </select>
              </label>
            ))}
          </section>
          <section>
            <h3>{t('avatar.colors')}</h3>
            {Object.keys(spec.colors).map(key => {
              if ((key === 'frame' && draft.options.glasses === 'none') ||
                  (key === 'strapWatch' && draft.options.watch === 'none')) return null
              const part = t(k('avatar.color.' + key))
              return (
                <div className="builder-row" key={key} role="group" aria-label={part}>
                  <span>{part}</span>
                  <div className="swatches">
                    {swatches(key).map(c => (
                      <button
                        key={c}
                        type="button"
                        className={'swatch' + (draft.colors[key] === c ? ' on' : '')}
                        style={{ background: c }}
                        aria-label={t('avatar.colorPick', { part, color: c })}
                        aria-pressed={draft.colors[key] === c}
                        onClick={() => color(key, c)}
                      />
                    ))}
                    <input type="color"
                      aria-label={t('avatar.colorCustom', { part: part.toLowerCase() })}
                      value={draft.colors[key]}
                      onChange={e => color(key, e.target.value)} />
                  </div>
                </div>
              )
            })}
          </section>
        </div>
      </div>
      <footer>
        {error && (
          <p className="builder-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="ghost" onClick={onClose} disabled={busy}>
          {t('avatar.cancel')}
        </button>
        <button type="button" className="primary" onClick={save} disabled={busy}>
          {busy ? t('avatar.saving') : t('avatar.save')}
        </button>
      </footer>
    </div>
  )
}
