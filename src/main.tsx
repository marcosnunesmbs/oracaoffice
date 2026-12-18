import React, { useEffect, useId, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { OfficeScene } from './scene'
import { labels, save, saved, useOffice, type Selection } from './data'
import { useOrcaTheme } from './theme'
import { drive, useDriveKeys, type Axis } from './drive'
import { nameOf } from './characters'
import { usePortrait } from './portrait'
import type { Person } from '../server/orca'
import './style.css'

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    rooms: 'M3 5h18v14H3z M9 5v14 M9 12h12',
    map: 'M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z M9 4v13 M15 7v13',
    person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2',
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
function Bust({ person, size = 30 }: { person: Person; size?: number }) {
  const url = usePortrait(person.id)
  const name = nameOf(person.id)
  return (
    <span className={'bust ' + person.state} style={{ width: size, height: size }}>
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
      title={nameOf(person.id) + ' — ' + person.title + ' (' + labels[person.state] + ')'}
    >
      <Bust person={person} />
      <span className="who">
        <span className="line">
          <b>{nameOf(person.id)}</b>
          {notice && <em aria-label="Novo aviso">●</em>}
          <time>{ago(person.stamp)}</time>
        </span>
        <span className="line sub">
          <span className={'lamp ' + (LAMP[person.state] || '')} />
          <span className="title">{person.title}</span>
          <code>{person.provider}</code>
        </span>
      </span>
    </button>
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
  const bottom = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const target = tab === 'history' ? person?.id : screen || person?.screen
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
        if (alive) timer = setTimeout(read, tab === 'screen' ? 1500 : 4000)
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
  }, [content?.messages?.length])
  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!person || !draft.trim() || pending.has(person.id)) return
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
          {person.provider} · {person.workspace} · {labels[person.state]}
          {person.lastSeen
            ? ' · Visto às ' +
              new Date(person.lastSeen).toLocaleTimeString('pt-BR')
            : ''}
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
            {content?.messages?.map((m: any, i: number) => (
              <article key={i}>
                <small>{m.role === 'user' ? 'VOCÊ' : person?.provider}</small>
                <p>{m.text}</p>
              </article>
            ))}
            {content && !content.messages?.length && (
              <p>Nenhuma mensagem disponível.</p>
            )}
          </>
        )}
        <div ref={bottom} />
      </div>
      {person && (
        <form onSubmit={send}>
          <label htmlFor="message">
            {person.kind === 'terminal'
              ? 'Mensagem ao agente'
              : 'Continuar conversa'}
          </label>
          <textarea
            id="message"
            maxLength={16000}
            value={draft}
            disabled={busy}
            onChange={(e) => {
              setDraft(e.target.value)
              drafts.set(person.id, e.target.value)
            }}
            placeholder="Escreva uma mensagem…"
          />
          <button
            disabled={
              busy ||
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
function NavPad({ beside }: { beside: boolean }) {
  return (
    <div className={'navpad' + (beside ? ' beside' : '')} role="group" aria-label="Navegação da câmera">
      <PadButton area="in" icon="plus" label="Aproximar (+ ou Shift+↑)" axis="zoom" value={1} />
      <PadButton area="out" icon="minus" label="Afastar (− ou Shift+↓)" axis="zoom" value={-1} />
      <PadButton area="tl" icon="turn-left" label="Girar para a esquerda (Q ou Shift+←)" axis="turn" value={1} />
      <PadButton area="tr" icon="turn-right" label="Girar para a direita (E ou Shift+→)" axis="turn" value={-1} />
      <PadButton area="up" icon="up" label="Mover para frente (↑)" axis="z" value={1} />
      <PadButton area="left" icon="left" label="Mover para a esquerda (←)" axis="x" value={-1} />
      <PadButton area="mid" icon="focus" label="Centralizar (Home)" onClick={() => drive.reframe?.()} />
      <PadButton area="right" icon="right" label="Mover para a direita (→)" axis="x" value={1} />
      <PadButton area="down" icon="down" label="Mover para trás (↓)" axis="z" value={-1} />
    </div>
  )
}
function Office() {
  const { snap, online, notices, read } = useOffice(),
    look = useOrcaTheme(),
    [selection, setSelection] = useState<Selection>(null),
    [query, setQuery] = useState(''),
    [expanded, setExpanded] = useState<Record<string, boolean>>(() => saved('expanded', {})),
    [view, setView] = useState(0),
    [list, setList] = useState(
      () => !window.matchMedia('(max-width: 650px)').matches && saved('sidebar', true),
    )
  const stage = useRef<HTMLElement>(null),
    { full, focus, toggle } = useFullscreen(stage)
  useDriveKeys()
  const narrow = () => window.matchMedia('(max-width: 650px)').matches
  const choose = (s: Selection) => {
    setSelection(s)
    if (s?.type === 'agent') {
      read(s.id)
      const owner = snap.people.find((p) => p.id === s.id)?.project
      if (owner && !expanded[owner]) expand(owner, true)
    }
    if (narrow()) setList(false)
  }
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
  const agent = snap.people.find(
      (p) => selection?.type === 'agent' && p.id === selection.id,
    ),
    screen = snap.screens.find(
      (t) => selection?.type === 'screen' && t.id === selection.id,
    )
  const room = snap.projects.find(
    (r) => r.id === (agent?.project || screen?.project || selection?.id),
  )
  const scope = room
    ? snap.people.filter((p) => p.project === room.id)
    : snap.people
  const active = scope.filter((p) => p.state === 'working').length,
    waiting = scope.filter((p) => p.state === 'attention').length
  const live = online && snap.at > 0 && !snap.error
  const time = snap.at ? new Date(snap.at).toLocaleTimeString('pt-BR') : '—'
  const stats: [string, string, number][] = [
    ...(room ? [] : [['rooms', 'salas', snap.projects.length] as [string, string, number]]),
    ['person', 'agentes', scope.length],
    ['activity', 'trabalhando', active],
    ['terminal', 'terminais', room ? snap.screens.filter((t) => t.project === room.id).length : snap.screens.length],
  ]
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
            PROJETOS <b>{snap.projects.length}</b>
          </div>
          <nav>
            {snap.projects.map((p) => {
              const q = query.trim().toLowerCase()
              const sessions = snap.people.filter((a) => a.project === p.id),
                work = sessions.some((a) => a.state === 'working'),
                ask = sessions.some((a) => a.state === 'attention')
              const byName = !q || p.name.toLowerCase().includes(q)
              const found = sessions.filter((a) =>
                (nameOf(a.id) + ' ' + a.title + ' ' + a.provider).toLowerCase().includes(q),
              )
              if (!byName && !found.length) return null
              // a search that only matches agents opens the project on them
              const shown = byName ? sessions : found
              const open = sessions.length > 0 && (!!expanded[p.id] || (!byName && !!q))
              return (
                <div className={'room' + (open ? ' open' : '')} key={p.id}>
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
                      <span className={'lamp ' + (ask ? 'attention' : work ? 'active' : '')} />
                      <span>{p.name}</span>
                      <b>{sessions.length}</b>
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
          className={'stage' + (focus ? ' focus' : '') + (full ? ' full' : '')}
        >
          <OfficeScene
            snap={snap}
            selection={selection}
            select={choose}
            notices={notices}
            view={view}
            look={look}
          />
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
              {stats.map(([icon, text, val]) => (
                <span key={icon} title={text}>
                  <Icon name={icon} size={13} />
                  <b>{val}</b> {text}
                </span>
              ))}
              {waiting > 0 && (
                <span className="ask">
                  <b>{waiting}</b> aguardando
                </span>
              )}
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
              className="icon"
              aria-label={full ? 'Sair da tela cheia' : 'Tela cheia'}
              title={full ? 'Sair da tela cheia (Esc)' : 'Tela cheia'}
              onClick={toggle}
            >
              <Icon name={full ? 'shrink' : 'expand'} size={16} />
            </button>
          </div>
          <div className="map-help">
            Arraste para orbitar · Role para aproximar · Setas movem · Shift+setas giram e aproximam
          </div>
          <NavPad beside={!!(agent || screen)} />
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
                <button className="icon ghost" aria-label="Fechar" onClick={home}>
                  ×
                </button>
              </div>
              <div className="roster-list">
                {snap.people
                  .filter((p) => p.project === room.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      className={p.state === 'attention' ? 'attention' : ''}
                      onClick={() => choose({ type: 'agent', id: p.id })}
                    >
                      <Bust person={p} size={24} />
                      {nameOf(p.id)}{' '}
                      <small>
                        {p.title} · {p.provider} · {labels[p.state]}{' '}
                        {notices[p.id] ? '●' : ''}
                      </small>
                    </button>
                  ))}
                {snap.screens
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
                {!snap.people.some((p) => p.project === room.id) &&
                  !snap.screens.some((t) => t.project === room.id) && (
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
              back={home}
            />
          )}
        </section>
      </div>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Office />)
