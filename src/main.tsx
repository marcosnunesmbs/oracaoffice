import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { OfficeScene } from './scene'
import { allocate, labels, save, saved, useOffice, visibleSnapshot, type Seats, type Selection } from './data'
import { useOrcaTheme } from './theme'
import { fallback } from '../server/palette'
import { drive, useDriveKeys, useView, type Axis } from './drive'
import { nameOf } from './characters'
import { usePortrait } from './portrait'
import { ProviderLogo, providerKey } from './provider'
import { Markdown } from './markdown.tsx'
import type { CityTimeMode } from './sky-time'
import { invokePrefix, loadSkills, skillQuery, suggest } from './skills'
import type { Skill } from '../server/skills'
import {
  chipLabel,
  freshness,
  percent,
  providerName,
  resetText,
  severity,
  useUsage,
  type ProviderUsage,
} from './usage'
import type { Person } from '../server/orca'
import './style.css'

const cityTimeModes = {
  clock: { icon: 'clock', label: 'Horário local', next: 'night' },
  night: { icon: 'moon', label: 'Noite fixa', next: 'day' },
  day: { icon: 'sun', label: 'Dia fixo', next: 'clock' },
} as const satisfies Record<CityTimeMode, { icon: string; label: string; next: CityTimeMode }>

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    rooms: 'M3 5h18v14H3z M9 5v14 M9 12h12',
    map: 'M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z M9 4v13 M15 7v13',
    person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
    city: 'M2 21h20 M4 21V10h5 M9 21V3h6v18 M15 9h5v12 M11.5 7h1 M11.5 11h1 M11.5 15h1 M17.5 13h1 M17.5 17h1 M6 14h1 M6 17h1',
    moon: 'M20.9 13.4A9 9 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z',
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
    clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M12 7v5l3 2',
    search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M15 15l6 6',
    terminal: 'M3 5h18v14H3z M6 9l3 3-3 3 M12 15h5',
    back: 'M14 6l-6 6 6 6',
    expand: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
    shrink: 'M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5',
    focus:
      'M12 3v3 M12 18v3 M3 12h3 M18 12h3 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    sidebar: 'M3 4h18v16H3z M9 4v16',
    send: 'M4 4l17 8-17 8 3-8z M7 12h14',
    activity: 'M2 12h5l3-8 4 16 3-8h5',
    plus: 'M12 5v14 M5 12h14',
    minus: 'M5 12h14',
    up: 'M6 15l6-6 6 6',
    down: 'M6 9l6 6 6-6',
    left: 'M15 6l-6 6 6 6',
    right: 'M9 6l6 6-6 6',
    chevron: 'M9 6l6 6-6 6',
    'turn-left': 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5',
    'turn-right': 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8 M21 3v5h-5',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    'eye-off': 'M3 3l18 18 M10.6 10.6a3 3 0 0 0 4.2 4.2 M9.9 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-4.1 4.9 M6.6 6.6A17.7 17.7 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.4-1',
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  )
}
async function api(path: string, options?: RequestInit) {
  const response = await fetch('/api/' + path, options)
  if (response.status === 401) {
    window.dispatchEvent(new Event('orca-office:unauthorized'))
    throw Error('Sessão expirada. Faça login novamente.')
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw Error(data.error || 'Destino indisponível no Orca.')
  }
  return response.json()
}
const drafts = new Map<string, string>(),
  pending = new Set<string>()
// "agora", "5 min", "23 h", "3 d" since the session last changed.
function ago(stamp: string) {
  const t = Number(stamp) || Date.parse(stamp)
  if (!t) return ''
  const s = (Date.now() - t) / 1000
  if (s < 60) return 'agora'
  if (s < 3600) return Math.floor(s / 60) + ' min'
  if (s < 86400) return Math.floor(s / 3600) + ' h'
  return Math.floor(s / 86400) + ' d'
}
// Head-and-shoulders picture of the agent's own 3D character.
function Bust({
  person,
  size = 30,
  notice = false,
}: {
  person: Person
  size?: number
  notice?: boolean
}) {
  const url = usePortrait(person.id)
  const name = nameOf(person.id)
  return (
    <span
      className={'bust ' + person.state + (notice ? ' notice' : '')}
      style={{ width: size, height: size }}
    >
      {url ? (
        <img src={url} alt="" draggable={false} />
      ) : (
        <i>{name.split(' ').map((w) => w[0]).join('')}</i>
      )}
    </span>
  )
}
const LAMP: Record<string, string> = { working: 'active working', attention: 'attention' }
function AgentLink({
  person,
  selected,
  notice,
  onClick,
}: {
  person: Person
  selected: boolean
  notice: boolean
  onClick: () => void
}) {
  return (
    <button
      className={'agent-link' + (selected ? ' selected' : '')}
      onClick={onClick}
      title={nameOf(person.id) + ' · ' + person.provider + ' — ' + person.title + ' (' + labels[person.state] + ')'}
    >
      <Bust person={person} notice={notice} />
      <span className="who">
        <span className="line">
          <b>{nameOf(person.id)}</b>
          {notice && <em aria-label="Novo aviso">●</em>}
          <time>{ago(person.stamp)}</time>
        </span>
        <span className="line sub">
          <span className={'lamp ' + (person.state !== 'attention' && notice ? 'ready' : LAMP[person.state] || '')} />
          <span className="title">{person.title}</span>
          {providerKey(person.provider) ? (
            <ProviderLogo provider={person.provider} size={13} />
          ) : (
            <code>{person.provider}</code>
          )}
        </span>
      </span>
    </button>
  )
}
// HUD counters: each one opens a list of what it counts; picking an entry
// selects it (room, agent or terminal) and the camera goes there.
type MenuEntry = {
  key: string
  label: string
  sub?: string
  person?: Person
  lamp?: string
  current?: boolean
  pick: () => void
}
type Stat = {
  id: string
  icon?: string
  text: string
  value: number
  tone?: 'ask' | 'ready'
  /** Text before the count ("Terminei aqui 2") and the button's tooltip. */
  lead?: boolean
  hint?: string
  empty: string
  entries: MenuEntry[]
}
function StatChip({
  stat,
  open,
  setOpen,
}: {
  stat: Stat
  open: boolean
  setOpen: (id: string | null) => void
}) {
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>('[aria-current="true"], button')?.focus()
  }, [open])
  const move = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(null)
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('button') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  return (
    <div className={'chip' + (stat.tone ? ' ' + stat.tone : '') + (open ? ' open' : '')}>
      <button
        className="chip-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        title={stat.hint || 'Ver ' + stat.text}
        onClick={() => setOpen(open ? null : stat.id)}
      >
        {stat.icon && <Icon name={stat.icon} size={13} />}
        {stat.lead ? (
          <>
            {stat.text} <b>{stat.value}</b>
          </>
        ) : (
          <>
            <b>{stat.value}</b> {stat.text}
          </>
        )}
        <Icon name="down" size={11} />
      </button>
      {open && (
        <div className="chip-menu" role="menu" aria-label={stat.text} ref={menu} onKeyDown={move}>
          {stat.entries.length ? (
            stat.entries.map((e) => (
              <button
                key={e.key}
                role="menuitem"
                aria-current={e.current || undefined}
                onClick={() => {
                  setOpen(null)
                  e.pick()
                }}
              >
                {e.person ? (
                  <Bust person={e.person} size={24} />
                ) : (
                  <span className={'lamp ' + (e.lamp || '')} />
                )}
                <span className="what">
                  <span>{e.label}</span>
                  {e.sub && <small>{e.sub}</small>}
                </span>
              </button>
            ))
          ) : (
            <p>{stat.empty}</p>
          )}
        </div>
      )}
    </div>
  )
}
// One chip per provider with usage data: 5 h · week (or month), colored by the
// most consumed window; clicking it shows plan, a bar per window and resets.
function UsageChip({
  usage,
  open,
  setOpen,
}: {
  usage: ProviderUsage
  open: boolean
  setOpen: (id: string | null) => void
}) {
  const id = 'usage:' + usage.provider
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) panel.current?.focus()
  }, [open])
  const label = chipLabel(usage)
  const name = providerName(usage.provider)
  const hasLogo = providerKey(usage.provider) !== null
  return (
    <div
      className={'chip usage ' + severity(usage) + (usage.stale ? ' stale' : '') + (open ? ' open' : '')}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault()
          setOpen(null)
        }
      }}
    >
      <button
        className="chip-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={name + ': ' + label}
        title={'Limites de uso: ' + name + (usage.stale ? ' (desatualizado)' : '')}
        onClick={() => setOpen(open ? null : id)}
      >
        <i className="gauge" aria-hidden />
        <ProviderLogo provider={usage.provider} size={13} />
        {!hasLogo && usage.provider + ' '}
        {label}
        <Icon name="down" size={11} />
      </button>
      {open && (
        <div
          className="chip-menu usage-panel"
          role="dialog"
          aria-label={'Limites de uso · ' + providerName(usage.provider)}
          tabIndex={-1}
          ref={panel}
        >
          <header>
            <b>
              <ProviderLogo provider={usage.provider} size={14} />
              {providerName(usage.provider)}
            </b>
            {usage.plan && <span>plano {usage.plan}</span>}
          </header>
          {usage.windows.map((w, i) => {
            const back = resetText(w)
            return (
              <div className="meter" key={i}>
                <div className="meter-line">
                  <span>{w.label}</span>
                  <b>{percent(w.used)}</b>
                </div>
                <div className="bar" role="meter" aria-label={w.label} aria-valuenow={w.used} aria-valuemin={0} aria-valuemax={100}>
                  <i style={{ width: Math.min(100, w.used) + '%' }} className={w.used >= 90 ? 'crit' : w.used >= 70 ? 'warn' : 'ok'} />
                </div>
                {back && <small>{w.used >= 100 ? 'esgotado · volta ' : 'reinicia '}{back}</small>}
              </div>
            )
          })}
          <footer className={usage.stale ? 'stale' : ''}>{freshness(usage)}</footer>
        </div>
      )}
    </div>
  )
}
function Station({
  person,
  screen,
  back,
}: {
  person?: Person
  screen?: string
  back: () => void
}) {
  const [tab, setTab] = useState(person ? 'history' : 'screen'),
    [content, setContent] = useState<any>(null),
    [err, setErr] = useState(''),
    [receipt, setReceipt] = useState(''),
    [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(drafts.get(person?.id || '') || '')
  // "/" suggestions: the installed skills (loaded on the first "/"), the highlighted
  // row, and the draft at which the user pressed Esc (the list stays shut until it changes).
  const [skills, setSkills] = useState<Skill[] | null>(null),
    [pick, setPick] = useState(0),
    [shut, setShut] = useState<string | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const listId = useId()
  const query = person ? skillQuery(draft, person) : null
  useEffect(() => {
    if (query === null || skills) return
    let alive = true
    void loadSkills().then((list) => alive && setSkills(list))
    return () => {
      alive = false
    }
  }, [query !== null, skills])
  const options = query !== null && skills && person ? suggest(skills, person.provider, query) : []
  // While the agent runs a turn the field is locked; while it waits on the user the field
  // gives way to a notice, since Orca answers those prompts only in its own window.
  const working = person?.state === 'working',
    waiting = person?.state === 'attention'
  const listOpen = query !== null && skills !== null && shut !== draft && !working
  useEffect(() => setPick(0), [query])
  const write = (text: string) => {
    setDraft(text)
    if (person) drafts.set(person.id, text)
  }
  const choose = (skill: Skill) => {
    if (!person) return
    const text = invokePrefix(person.provider) + skill.name + ' '
    write(text)
    requestAnimationFrame(() => {
      field.current?.focus()
      field.current?.setSelectionRange(text.length, text.length)
    })
  }
  const keys = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!listOpen) return
    if (e.key === 'Escape') setShut(draft)
    else if (!options.length) return
    else if (e.key === 'ArrowDown') setPick((pick + 1) % options.length)
    else if (e.key === 'ArrowUp') setPick((pick - 1 + options.length) % options.length)
    else if (e.key === 'Enter' || e.key === 'Tab') choose(options[pick])
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  const bottom = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const target = tab === 'history' ? person?.id : screen || person?.screen
  // Re-read faster while a turn runs, so the activity indicator keeps up.
  const live = useRef(false)
  live.current = working || !!content?.working
  const [revealing, setRevealing] = useState(false),
    [revealed, setRevealed] = useState('')
  async function reveal() {
    if (!person) return
    setRevealing(true)
    try {
      const r = await api('reveal/' + encodeURIComponent(person.id), { method: 'POST' })
      setRevealed(
        r.shown
          ? 'Aberto no Orca.'
          : r.opened
            ? 'Projeto ' + r.where.project + ' aberto no Orca. Procure a aba "' + r.where.title + '".'
            : 'O Orca não confirmou. Abra no Orca: ' + r.where.project + ' · "' + r.where.title + '".',
      )
    } catch {
      setRevealed('O Orca não confirmou. Abra no Orca: ' + person.workspace + ' · "' + person.title + '".')
    } finally {
      if (mounted.current) setRevealing(false)
    }
  }
  useEffect(() => {
    let alive = true,
      timer: ReturnType<typeof setTimeout>
    const controller = new AbortController()
    setContent(null)
    setErr('')
    async function read() {
      try {
        const r = await api(tab + '/' + encodeURIComponent(target!), {
          signal: controller.signal,
        })
        if (alive) {
          setContent(r)
          setErr('')
        }
      } catch (e) {
        if (alive) setErr((e as Error).message)
      } finally {
        if (alive) timer = setTimeout(read, tab === 'screen' ? 1500 : live.current ? 2000 : 4000)
      }
    }
    if (target) void read()
    return () => {
      alive = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [target, tab])
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [content?.messages?.length, live.current])
  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!person || !draft.trim() || pending.has(person.id) || working || waiting) return
    pending.add(person.id)
    setBusy(true)
    try {
      const r = await api('message/' + encodeURIComponent(person.id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: draft, action: crypto.randomUUID() }),
      })
      if (!r.accepted) throw Error('Envio recusado.')
      drafts.delete(person.id)
      if (mounted.current) {
        setDraft('')
        setReceipt(
          (r.queued
            ? 'Na fila'
            : person.kind === 'terminal'
              ? 'Mensagem ao agente entregue'
              : 'Mensagem aceita') + (r.requestId ? ' · ' + r.requestId : ''),
        )
      }
    } catch (e) {
      if (mounted.current)
        setReceipt('Envio sem confirmação. ' + (e as Error).message)
    } finally {
      pending.delete(person.id)
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <section className="station">
      <div className="panel-heading">
        <button
          className="icon"
          aria-label="Voltar ao escritório"
          onClick={back}
        >
          <Icon name="back" />
        </button>
        {person && <Bust person={person} size={38} />}
        <div>
          <small className={person ? 'name' : ''}>{person ? nameOf(person.id) : 'ESTAÇÃO'}</small>
          <h2>{person?.title || 'Terminal'}</h2>
        </div>
      </div>
      {person && (
        <p className="meta">
          {providerKey(person.provider) ? (
            <span className="meta-provider" title={person.provider} aria-label={person.provider}>
              <ProviderLogo provider={person.provider} size={13} />
            </span>
          ) : (
            person.provider
          )}
          <span>· {person.workspace} · {labels[person.state]}
            {person.lastSeen
              ? ' · Visto às ' +
                new Date(person.lastSeen).toLocaleTimeString('pt-BR')
              : ''}
          </span>
        </p>
      )}
      <div className="tabs">
        {person && (
          <button
            aria-pressed={tab === 'history'}
            onClick={() => setTab('history')}
          >
            {person.kind === 'terminal' ? 'Transcrição' : 'Conversa'}
          </button>
        )}
        {(screen || person?.screen) && (
          <button
            aria-pressed={tab === 'screen'}
            onClick={() => setTab('screen')}
          >
            Tela do terminal
          </button>
        )}
      </div>
      <div className="transcript">
        {err && <p role="status">{err}</p>}
        {!content && !err && <p>Consultando o Orca…</p>}
        {tab === 'screen' ? (
          <pre>{content?.text}</pre>
        ) : (
          <>
            {content?.limited && <small>Trecho disponível no Orca</small>}
            {content?.messages?.map((m: any, i: number, all: any[]) => {
              const mine = m.role === 'user'
              // the label only opens a run of bubbles from the same side
              const first = i === 0 || (all[i - 1].role === 'user') !== mine
              return (
                <article key={i} className={'msg ' + (mine ? 'me' : 'agent') + (first ? ' first' : '')}>
                  {first && <small>{mine ? 'Você' : person?.provider}</small>}
                  {mine ? (
                    <div className="bubble plain">{m.text}</div>
                  ) : (
                    <div className="bubble md">
                      <Markdown text={String(m.text ?? '')} />
                    </div>
                  )}
                </article>
              )
            })}
            {content && !content.messages?.length && (
              <p>Nenhuma mensagem disponível.</p>
            )}
            {(working || content?.working) && (
              <div className="typing msg agent" role="status" aria-label="Agente trabalhando">
                <span className="dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {content?.tool ? 'Usando ' + content.tool + '…' : 'Trabalhando…'}
              </div>
            )}
          </>
        )}
        <div ref={bottom} />
      </div>
      {person && waiting && (
        <div className="waiting" role="status">
          <p>
            <b>Aguardando você.</b> Este agente aguarda uma confirmação, permissão ou escolha.
            Responda no Orca.
          </p>
          <button type="button" onClick={reveal} disabled={revealing}>
            {revealing ? 'Abrindo…' : 'Abrir no Orca'}
          </button>
          {revealed && <p>{revealed}</p>}
        </div>
      )}
      {person && !waiting && (
        <form onSubmit={send}>
          <label htmlFor="message">
            {person.kind === 'terminal'
              ? 'Mensagem ao agente'
              : 'Continuar conversa'}
          </label>
          <div className="composer">
            {listOpen && (
              <ul className="skill-list" id={listId} role="listbox" aria-label="Skills do agente">
                {options.length ? (
                  options.map((skill, i) => (
                    <li
                      key={skill.name}
                      id={listId + '-' + i}
                      role="option"
                      aria-selected={i === pick}
                      ref={i === pick ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                      onMouseEnter={() => setPick(i)}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        choose(skill)
                      }}
                    >
                      <b>
                        {invokePrefix(person.provider)}
                        {skill.name}
                      </b>
                      {skill.description && <span>{skill.description}</span>}
                    </li>
                  ))
                ) : (
                  <li className="empty" role="presentation">
                    Nenhuma skill encontrada para {person.provider}.
                  </li>
                )}
              </ul>
            )}
            <textarea
              id="message"
              ref={field}
              maxLength={16000}
              value={draft}
              disabled={busy || working}
              onChange={(e) => write(e.target.value)}
              onKeyDown={keys}
              aria-autocomplete={person.kind === 'chat' ? 'list' : undefined}
              aria-controls={listOpen ? listId : undefined}
              aria-expanded={person.kind === 'chat' ? listOpen : undefined}
              aria-activedescendant={listOpen && options.length ? listId + '-' + pick : undefined}
              placeholder={
                working
                  ? 'Aguarde o agente terminar o turno.'
                  : person.kind === 'chat'
                    ? 'Escreva uma mensagem… ("/" para skills)'
                    : 'Escreva uma mensagem…'
              }
            />
          </div>
          <button
            disabled={
              busy ||
              working ||
              !draft.trim() ||
              ['unknown', 'sleeping'].includes(person.state) ||
              (person.kind === 'terminal' && !person.screen)
            }
          >
            <Icon name="send" size={14} />
            {busy ? 'Enviando…' : 'Enviar'}
          </button>
          {['unknown', 'sleeping'].includes(person.state) && (
            <p>Confira ou reabra o workspace no Orca para retomar.</p>
          )}
          {working && <p>Aguarde o agente terminar o turno.</p>}
          {receipt && <p role="status">{receipt}</p>}
        </form>
      )}
    </section>
  )
}
// Real fullscreen on the stage when the browser allows it; otherwise a CSS
// focus mode that covers the window (e.g. inside an embedded browser).
function useFullscreen(target: React.RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false),
    [focus, setFocus] = useState(false)
  useEffect(() => {
    const sync = () => setNative(document.fullscreenElement === target.current)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocus(false)
    }
    document.addEventListener('fullscreenchange', sync)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      window.removeEventListener('keydown', key)
    }
  }, [target])
  const toggle = async () => {
    if (native) return void (await document.exitFullscreen().catch(() => {}))
    if (focus) return setFocus(false)
    try {
      await target.current!.requestFullscreen()
    } catch {
      setFocus(true)
    }
  }
  return { full: native || focus, focus, toggle }
}
// On-screen camera pad: hold a button to keep moving (same axes as the keyboard).
function PadButton({
  label,
  icon,
  axis,
  value,
  area,
  onClick,
}: {
  label: string
  icon: string
  axis?: Axis
  value?: number
  area: string
  onClick?: () => void
}) {
  const id = useId()
  const hold = axis
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drive.press(id, axis, value!)
        },
        onPointerUp: () => drive.release(id),
        onPointerCancel: () => drive.release(id),
        onLostPointerCapture: () => drive.release(id),
        // keyboard activation (Enter/Space) arrives as a click without a pointer
        onClick: (e: React.MouseEvent) => {
          if (e.detail === 0) {
            drive.press(id, axis, value!)
            drive.release(id)
          }
        },
      }
    : { onClick }
  return (
    <button
      className="icon"
      style={{ gridArea: area }}
      aria-label={label}
      title={label}
      onContextMenu={(e) => e.preventDefault()}
      {...hold}
    >
      <Icon name={icon} size={15} />
    </button>
  )
}
function NavPad({ beside, person }: { beside: boolean; person: boolean }) {
  const go = person ? 'Andar' : 'Mover'
  return (
    <div
      className={'navpad' + (beside ? ' beside' : '')}
      role="group"
      aria-label={person ? 'Navegação em primeira pessoa' : 'Navegação da câmera'}
    >
      {!person && (
        <>
          <PadButton area="in" icon="plus" label="Aproximar (+ ou Shift+↑)" axis="zoom" value={1} />
          <PadButton area="out" icon="minus" label="Afastar (− ou Shift+↓)" axis="zoom" value={-1} />
        </>
      )}
      <PadButton area="tl" icon="turn-left" label="Girar para a esquerda (Q ou Shift+←)" axis="turn" value={1} />
      <PadButton area="tr" icon="turn-right" label="Girar para a direita (E ou Shift+→)" axis="turn" value={-1} />
      <PadButton area="up" icon="up" label={go + ' para frente (↑)'} axis="z" value={1} />
      <PadButton area="left" icon="left" label={go + ' para a esquerda (←)'} axis="x" value={-1} />
      <PadButton
        area="mid"
        icon="focus"
        label={person ? 'Ir até a seleção (Home)' : 'Centralizar (Home)'}
        onClick={() => drive.reframe?.()}
      />
      <PadButton area="right" icon="right" label={go + ' para a direita (→)'} axis="x" value={1} />
      <PadButton area="down" icon="down" label={go + ' para trás (↓)'} axis="z" value={-1} />
    </div>
  )
}
// Darkens the stage for a moment while the user is teleported (first person).
function Fade() {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    drive.flash = () => {
      const d = el.current
      if (!d) return
      d.classList.remove('on')
      void d.offsetWidth // restart the animation
      d.classList.add('on')
    }
    return () => {
      drive.flash = null
    }
  }, [])
  return <div ref={el} className="fade" aria-hidden="true" />
}
function Office({ onLogout }: { onLogout: () => void }) {
  const { snap, online, notices, read } = useOffice(),
    look = useOrcaTheme(),
    usage = useUsage(),
    [selection, setSelection] = useState<Selection>(null),
    [query, setQuery] = useState(''),
    [menu, setMenu] = useState<string | null>(null),
    [expanded, setExpanded] = useState<Record<string, boolean>>(() => saved('expanded', {})),
    [hidden, setHidden] = useState<Record<string, boolean>>(() => saved('hidden', {})),
    [view, setView] = useState(0),
    [mode, setMode] = useView(),
    [city, setCity] = useState(() => saved<boolean>('show-city', false) === true),
    [cityTime, setCityTime] = useState<CityTimeMode>(() => {
      const stored = saved<string>('city-time-mode', 'clock')
      return stored === 'day' || stored === 'night' ? stored : 'clock'
    }),
    [list, setList] = useState(
      () => !window.matchMedia('(max-width: 650px)').matches && saved('sidebar', true),
    )
  const stage = useRef<HTMLElement>(null),
    { full, focus, toggle } = useFullscreen(stage)
  const cityClock = cityTimeModes[cityTime]
  useDriveKeys()
  useEffect(() => {
    if (!menu) return
    const away = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest?.('.chip')) setMenu(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [menu])
  const visible = useMemo(() => visibleSnapshot(snap, hidden), [snap, hidden])
  const allSeats = useMemo(() => allocate(saved('seats', {}), snap.people), [snap.people])
  useEffect(() => {
    if (snap.at) save('seats', allSeats)
  }, [allSeats, snap.at])
  const visibleSeats = useMemo(() => {
    const out: Seats = {}
    for (const p of visible.projects) if (allSeats[p.id]) out[p.id] = allSeats[p.id]
    return out
  }, [allSeats, visible.projects])
  const ownerOf = (s: Selection) =>
    !s
      ? undefined
      : s.type === 'project'
        ? s.id
        : s.type === 'agent'
          ? snap.people.find((p) => p.id === s.id)?.project
          : s.type === 'screen'
            ? snap.screens.find((t) => t.id === s.id)?.project
            : undefined
  const setProjectHidden = (id: string, off: boolean) => {
    setHidden((all) => {
      const next = { ...all }
      if (off) next[id] = true
      else delete next[id]
      save('hidden', next)
      return next
    })
    if (off && (selection?.type === 'island' || ownerOf(selection) === id)) setSelection(null)
  }
  const narrow = () => window.matchMedia('(max-width: 650px)').matches
  const choose = (s: Selection) => {
    const owner = ownerOf(s)
    if (owner && hidden[owner]) setProjectHidden(owner, false)
    setSelection(s)
    if (s?.type === 'agent') {
      read(s.id)
      if (owner && !expanded[owner]) expand(owner, true)
    }
    if (narrow()) setList(false)
  }
  const close = () => choose(null)
  const home = () => {
    choose(null)
    setView((v) => v + 1)
  }
  const expand = (id: string, value?: boolean) =>
    setExpanded((all) => {
      const next = { ...all, [id]: value ?? !all[id] }
      save('expanded', next)
      return next
    })
  const toggleList = () =>
    setList((v) => {
      if (!narrow()) save('sidebar', !v)
      return !v
    })
  const agent = visible.people.find(
      (p) => selection?.type === 'agent' && p.id === selection.id,
    ),
    screen = visible.screens.find(
      (t) => selection?.type === 'screen' && t.id === selection.id,
    )
  const room = visible.projects.find(
    (r) => r.id === (agent?.project || screen?.project || selection?.id),
  )
  const scope = room
    ? visible.people.filter((p) => p.project === room.id)
    : visible.people
  const active = scope.filter((p) => p.state === 'working').length,
    waiting = scope.filter((p) => p.state === 'attention').length
  // a finished turn the user has not read yet; "aguardando" wins when both apply
  const unread = (p: Person) => p.state !== 'attention' && !!notices[p.id]
  const ready = scope.filter(unread)
  const live = online && snap.at > 0 && !snap.error
  const time = snap.at ? new Date(snap.at).toLocaleTimeString('pt-BR') : '—'
  const roomName = (id: string) => visible.projects.find((r) => r.id === id)?.name || ''
  const agentEntry = (p: Person): MenuEntry => ({
    key: p.id,
    label: nameOf(p.id),
    sub: (room ? '' : roomName(p.project) + ' · ') + p.title + ' · ' + labels[p.state],
    person: p,
    current: agent?.id === p.id,
    pick: () => choose({ type: 'agent', id: p.id }),
  })
  const screensIn = room ? visible.screens.filter((t) => t.project === room.id) : visible.screens
  const stats: Stat[] = [
    {
      id: 'rooms',
      icon: 'rooms',
      text: 'salas',
      value: visible.projects.length,
      empty: 'Nenhuma sala',
      entries: visible.projects.map((r) => {
        const inside = visible.people.filter((p) => p.project === r.id)
        const ask = inside.filter((p) => p.state === 'attention').length,
          done = inside.filter(unread).length,
          work = inside.filter((p) => p.state === 'working').length
        return {
          key: r.id,
          label: r.name,
          sub:
            inside.length + (inside.length === 1 ? ' agente' : ' agentes') +
            (work ? ' · ' + work + ' trabalhando' : '') +
            (ask ? ' · ' + ask + ' aguardando' : '') +
            (done ? ' · ' + done + (done === 1 ? ' concluído' : ' concluídos') : ''),
          lamp: ask ? 'attention' : done ? 'ready' : work ? 'active' : '',
          current: room?.id === r.id,
          pick: () => choose({ type: 'project', id: r.id }),
        }
      }),
    },
    {
      id: 'people',
      icon: 'person',
      text: 'agentes',
      value: scope.length,
      empty: 'Nenhum agente nesta sala',
      entries: scope.map(agentEntry),
    },
    {
      id: 'working',
      icon: 'activity',
      text: 'trabalhando',
      value: active,
      empty: 'Ninguém trabalhando agora',
      entries: scope.filter((p) => p.state === 'working').map(agentEntry),
    },
    {
      id: 'screens',
      icon: 'terminal',
      text: 'terminais',
      value: screensIn.length,
      empty: 'Nenhum terminal',
      entries: screensIn.map((t) => ({
        key: t.id,
        label: t.title,
        sub: (room ? '' : roomName(t.project) + ' · ') + (t.live ? 'ao vivo' : 'desconectado'),
        lamp: t.live ? 'active' : '',
        current: screen?.id === t.id,
        pick: () => choose({ type: 'screen', id: t.id }),
      })),
    },
  ]
  if (waiting > 0)
    stats.push({
      id: 'ask',
      text: 'aguardando',
      tone: 'ask',
      value: waiting,
      empty: '',
      entries: scope.filter((p) => p.state === 'attention').map(agentEntry),
    })
  if (ready.length > 0)
    stats.push({
      id: 'ready',
      text: 'Terminei aqui',
      lead: true,
      hint: 'Agentes que terminaram o turno e ainda não foram lidos',
      tone: 'ready',
      value: ready.length,
      empty: '',
      entries: ready.map(agentEntry),
    })
  return (
    <main className={list ? 'app' : 'app collapsed'}>
      <header>
        <button
          className="icon ghost"
          aria-label={list ? 'Recolher diretório' : 'Mostrar diretório'}
          aria-expanded={list}
          onClick={toggleList}
        >
          <Icon name="sidebar" size={16} />
        </button>
        <div className="brand">
          <span className="logo">
            <i />
            <i />
            <i />
          </span>
          Orca <strong>Office</strong>
        </div>
        <div className="host" title={'Tema: ' + (look.dark ? 'escuro' : 'claro')}>
          <span className={'dot ' + (live ? 'on' : '')} />
          {live ? 'Conectado' : snap.at ? 'Reconectando' : 'Conectando'}
          <time>{time}</time>
        </div>
        <button
          className="icon ghost"
          aria-label="Sair"
          title="Sair"
          onClick={onLogout}
        >
          <Icon name="logout" size={15} />
        </button>
      </header>
      <div className="shell">
        <aside className="sidebar">
          <label className="search">
            <Icon name="search" size={14} />
            <input
              placeholder="Buscar projeto ou agente"
              aria-label="Buscar projeto ou agente"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="list-label">
            PROJETOS{' '}
            <b>
              {visible.projects.length < snap.projects.length
                ? `${visible.projects.length}/${snap.projects.length}`
                : snap.projects.length}
            </b>
          </div>
          <nav>
            {snap.projects.map((p) => {
              const q = query.trim().toLowerCase()
              const sessions = snap.people.filter((a) => a.project === p.id),
                work = sessions.some((a) => a.state === 'working'),
                ask = sessions.some((a) => a.state === 'attention'),
                done = sessions.some(unread)
              const byName = !q || p.name.toLowerCase().includes(q)
              const found = sessions.filter((a) =>
                (nameOf(a.id) + ' ' + a.title + ' ' + a.provider).toLowerCase().includes(q),
              )
              if (!byName && !found.length) return null
              // a search that only matches agents opens the project on them
              const shown = byName ? sessions : found
              const open = sessions.length > 0 && (!!expanded[p.id] || (!byName && !!q))
              const off = !!hidden[p.id]
              return (
                <div className={'room' + (open ? ' open' : '') + (off ? ' hidden' : '')} key={p.id}>
                  <div className="room-row">
                    <button
                      className="chev"
                      aria-label={(open ? 'Recolher' : 'Mostrar') + ' agentes de ' + p.name}
                      aria-expanded={open}
                      disabled={!sessions.length}
                      onClick={() => expand(p.id, !open)}
                    >
                      <Icon name="chevron" size={12} />
                    </button>
                    <button
                      className={'room-link ' + (room?.id === p.id ? 'selected' : '')}
                      onClick={() => choose({ type: 'project', id: p.id })}
                    >
                      <span className={'lamp ' + (ask ? 'attention' : done ? 'ready' : work ? 'active' : '')} />
                      <span>{p.name}</span>
                      <b>{sessions.length}</b>
                    </button>
                    <button
                      className="eye"
                      aria-label={(off ? 'Mostrar ' : 'Ocultar ') + p.name + ' no cenário'}
                      aria-pressed={off}
                      title={off ? 'Mostrar no cenário' : 'Ocultar do cenário'}
                      onClick={() => setProjectHidden(p.id, !off)}
                    >
                      <Icon name={off ? 'eye-off' : 'eye'} size={13} />
                    </button>
                  </div>
                  {open && (
                    <div className="agent-list">
                      {shown.map((a) => (
                        <AgentLink
                          key={a.id}
                          person={a}
                          selected={agent?.id === a.id}
                          notice={!!notices[a.id]}
                          onClick={() => choose({ type: 'agent', id: a.id })}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>
        </aside>
        <section
          ref={stage}
          className={'stage' + (focus ? ' focus' : '') + (full ? ' full' : '') + (city ? ' city-visible' : '')}
        >
          <OfficeScene
            snap={visible}
            seats={visibleSeats}
            selection={selection}
            select={choose}
            notices={notices}
            view={view}
            look={look}
            mode={mode}
            city={city}
            cityTime={cityTime}
          />
          <Fade />
          <div className="hud">
            <button
              className="crumb"
              onClick={home}
              disabled={!selection}
              title="Planta geral"
            >
              <Icon name="map" size={14} />
              {room ? 'Escritório' : 'Visão geral'}
            </button>
            {room && (
              <>
                <span className="sep">/</span>
                <h1>{room.name}</h1>
              </>
            )}
            <div className="chips">
              {stats.map((stat) => (
                <StatChip key={stat.id} stat={stat} open={menu === stat.id} setOpen={setMenu} />
              ))}
              {usage?.providers.map((p) => (
                <UsageChip
                  key={p.provider}
                  usage={p}
                  open={menu === 'usage:' + p.provider}
                  setOpen={setMenu}
                />
              ))}
            </div>
          </div>
          <div className="tools">
            <button
              className="icon"
              aria-label="Enquadrar escritório"
              title="Enquadrar escritório"
              onClick={home}
            >
              <Icon name="focus" size={16} />
            </button>
            <button
              className={'icon' + (mode === 'person' ? ' on' : '')}
              aria-label="Primeira pessoa"
              aria-pressed={mode === 'person'}
              title={mode === 'person' ? 'Voltar à vista aérea' : 'Primeira pessoa: andar pelo escritório'}
              onClick={() => setMode(mode === 'person' ? 'orbit' : 'person')}
            >
              <Icon name="person" size={16} />
            </button>
            <button
              className={'icon' + (city ? ' on' : '')}
              aria-label="Cenário externo"
              aria-pressed={city}
              title={city ? 'Ocultar cidade' : 'Mostrar cidade'}
              onClick={() => {
                save('show-city', !city)
                setCity(!city)
              }}
            >
              <Icon name="city" size={16} />
            </button>
            {city && (
              <button
                className="icon"
                aria-label={'Hora da cidade (' + cityClock.label + ')'}
                title={cityClock.label + ' · Próximo modo ' + cityTimeModes[cityClock.next].label.toLowerCase()}
                onClick={() => {
                  save('city-time-mode', cityClock.next)
                  setCityTime(cityClock.next)
                }}
              >
                <Icon name={cityClock.icon} size={16} />
              </button>
            )}
            <button
              className="icon"
              aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'}
              title={full ? 'Sair da tela cheia (Esc)' : 'Tela cheia'}
              onClick={toggle}
            >
              <Icon name={full ? 'shrink' : 'expand'} size={16} />
            </button>
          </div>
          <div className="map-help">
            {mode === 'person'
              ? 'Arraste para olhar · Setas ou WASD andam · Q/E giram · Clique num agente para ir até ele'
              : 'Arraste para orbitar · Role para aproximar · Setas movem · Shift+setas giram e aproximam'}
          </div>
          <NavPad beside={!!(agent || screen)} person={mode === 'person'} />
          {(!online || !!snap.error || snap.partial) && (
            <div className="warning" role="status">
              {snap.error ||
                (snap.partial ? 'Inventário parcial' : 'Conectando ao escritório…')}
              {snap.at > 0 && ' · ' + time}
            </div>
          )}
          {room && !agent && !screen && (
            <div className="roster">
              <div className="roster-head">
                <h2>Estações</h2>
                <button className="icon ghost" aria-label="Fechar" onClick={close}>
                  ×
                </button>
              </div>
              <div className="roster-list">
                {visible.people
                  .filter((p) => p.project === room.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      className={p.state === 'attention' ? 'attention' : unread(p) ? 'ready' : ''}
                      onClick={() => choose({ type: 'agent', id: p.id })}
                    >
                      <Bust person={p} size={24} notice={!!notices[p.id]} />
                      {nameOf(p.id)}{' '}
                      <small>
                        {p.title} · {p.provider} · {labels[p.state]}{' '}
                        {notices[p.id] ? '●' : ''}
                      </small>
                    </button>
                  ))}
                {visible.screens
                  .filter((t) => t.project === room.id)
                  .map((t) => (
                    <button
                      key={t.id}
                      onClick={() => choose({ type: 'screen', id: t.id })}
                    >
                      <Icon name="terminal" size={14} />
                      {t.title}
                    </button>
                  ))}
                {!visible.people.some((p) => p.project === room.id) &&
                  !visible.screens.some((t) => t.project === room.id) && (
                    <p>Esta sala está livre.</p>
                  )}
              </div>
            </div>
          )}
          {(agent || screen) && (
            <Station
              key={selection!.id}
              person={agent}
              screen={screen?.id}
              back={close}
            />
          )}
        </section>
      </div>
    </main>
  )
}
function applyFallbackTheme() {
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const root = document.documentElement
  for (const [k, v] of Object.entries(fallback[dark ? 'dark' : 'light'].tokens)) {
    root.style.setProperty(k, v)
  }
  root.dataset.scheme = dark ? 'dark' : 'light'
  root.style.colorScheme = dark ? 'dark' : 'light'
}

function LoginScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error || 'Senha inválida.')
        return
      }
      setPassword('')
      onAuthenticated()
    } catch {
      setError('Não foi possível conectar ao servidor.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="brand">
          <span className="logo">
            <i />
            <i />
            <i />
          </span>
          Orca <strong>Office</strong>
        </div>
        <p>Acesso protegido. Digite a senha para entrar no escritório.</p>
        <label htmlFor="admin-password">Senha</label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={busy}
          placeholder="••••••••"
        />
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || !password}>
          {busy ? 'Verificando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}

function AuthGate() {
  const [state, setState] = useState<'checking' | 'locked' | 'open'>('checking')
  useEffect(() => {
    applyFallbackTheme()
    let alive = true
    const check = () =>
      fetch('/api/auth/status')
        .then((r) => (r.ok ? r.json() : { authenticated: false }))
        .then((d) => alive && setState(d?.authenticated ? 'open' : 'locked'))
        .catch(() => alive && setState('locked'))
    void check()
    const onUnauthorized = () => setState('locked')
    window.addEventListener('orca-office:unauthorized', onUnauthorized)
    return () => {
      alive = false
      window.removeEventListener('orca-office:unauthorized', onUnauthorized)
    }
  }, [])
  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    setState('locked')
  }
  if (state === 'checking') return <main className="login-screen" aria-busy="true" />
  if (state === 'locked') return <LoginScreen onAuthenticated={() => setState('open')} />
  return <Office onLogout={logout} />
}

createRoot(document.getElementById('root')!).render(<AuthGate />)
