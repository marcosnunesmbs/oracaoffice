import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { OfficeScene } from './scene'
import { labels, useOffice, type Selection } from './data'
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
    send: 'M4 4l17 8-17 8 3-8z M7 12h14',
    activity: 'M2 12h5l3-8 4 16 3-8h5',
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
        <div>
          <small>ESTAÇÃO</small>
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
function Office() {
  const { snap, online, notices, read } = useOffice(),
    [selection, setSelection] = useState<Selection>(null),
    [query, setQuery] = useState(''),
    [view, setView] = useState(0),
    [list, setList] = useState(false)
  const choose = (s: Selection) => {
    setSelection(s)
    if (s?.type === 'agent') read(s.id)
    setList(false)
  }
  const home = () => {
    choose(null)
    setView((v) => v + 1)
  }
  const agent = snap.people.find(
      (p) => selection?.type === 'agent' && p.id === selection.id,
    ),
    screen = snap.screens.find(
      (t) => selection?.type === 'screen' && t.id === selection.id,
    )
  const room = snap.projects.find(
    (r) => r.id === (agent?.project || screen?.project || selection?.id),
  )
  const active = snap.people.filter((p) => p.state === 'working').length
  const live = online && snap.at > 0 && !snap.error
  const time = snap.at ? new Date(snap.at).toLocaleTimeString('pt-BR') : '—'
  return (
    <main>
      <header>
        <div className="brand">
          <span className="logo">
            <i />
            <i />
            <i />
          </span>
          Orca <strong>Office</strong>
        </div>
        <div className="host">
          <span className={'dot ' + (live ? 'on' : '')} />
          {live
            ? 'Orca conectado'
            : snap.at
              ? 'Reconectando'
              : 'Conectando'}{' '}
          <em>/</em> Local
        </div>
      </header>
      <div className="shell">
        <aside className={list ? 'sidebar open' : 'sidebar'}>
          <div className="side-title">
            <Icon name="rooms" />
            <h2>Diretório</h2>
          </div>
          <label className="search">
            <Icon name="search" size={16} />
            <input
              placeholder="Buscar projeto"
              aria-label="Buscar projeto"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="list-label">
            PROJETOS <b>{snap.projects.length}</b>
          </div>
          <nav>
            {snap.projects
              .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
              .map((p) => {
                const sessions = snap.people.filter((a) => a.project === p.id),
                  work = sessions.some((a) => a.state === 'working')
                return (
                  <button
                    className={
                      'room-link ' + (room?.id === p.id ? 'selected' : '')
                    }
                    key={p.id}
                    onClick={() => choose({ type: 'project', id: p.id })}
                  >
                    <span className={'lamp ' + (work ? 'active' : '')} />
                    <span>{p.name}</span>
                    <b>{sessions.length}</b>
                  </button>
                )
              })}
          </nav>
          <div className="side-foot">
            <Icon name="activity" size={15} />
            Última leitura <time>{time}</time>
          </div>
        </aside>
        <section className="workspace">
          <div className="intro">
            <div>
              <small>ESCRITÓRIO VIRTUAL</small>
              <h1>{room?.name || 'Visão geral'}</h1>
            </div>
            <button className="overview" onClick={home}>
              <Icon name="map" size={16} /> Planta geral
            </button>
            <button className="mobile" onClick={() => setList((v) => !v)}>
              Diretório
            </button>
          </div>
          <div className="stats">
            {[
              ['rooms', 'Salas', snap.projects.length],
              ['person', 'Agentes', snap.people.length],
              ['activity', 'Trabalhando', active],
              ['terminal', 'Terminais', snap.screens.length],
            ].map(([icon, text, val]) => (
              <div key={icon}>
                <Icon name={String(icon)} />
                <span>{text}</span>
                <strong>{val}</strong>
              </div>
            ))}
          </div>
          <div className="map">
            <OfficeScene
              snap={snap}
              selection={selection}
              select={choose}
              notices={notices}
              view={view}
            />
            <div className="map-name">
              <span className="dot on" /> Planta 3D
            </div>
            <button
              className="fit"
              aria-label="Enquadrar escritório"
              onClick={home}
            >
              <Icon name="expand" />
            </button>
            <div className="map-help">
              Arraste para orbitar · Role para aproximar
            </div>
            {(!online || !!snap.error || snap.partial) && (
              <div className="warning" role="status">
                {snap.error ||
                  (snap.partial
                    ? 'Inventário parcial'
                    : 'Conectando ao escritório…')}
                {snap.at > 0 && ' · ' + time}
              </div>
            )}
          </div>
          {room && !agent && !screen && (
            <div className="roster">
              <div className="roster-head">
                <h2>Estações</h2>
                <button onClick={home}>Fechar</button>
              </div>
              {snap.people
                .filter((p) => p.project === room.id)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => choose({ type: 'agent', id: p.id })}
                  >
                    <Icon name="person" />
                    {p.title}{' '}
                    <small>
                      {p.provider} · {labels[p.state]}{' '}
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
                    <Icon name="terminal" />
                    {t.title}
                  </button>
                ))}
              {!snap.people.some((p) => p.project === room.id) &&
                !snap.screens.some((t) => t.project === room.id) && (
                  <p>Esta sala está livre.</p>
                )}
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
