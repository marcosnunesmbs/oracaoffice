export type Inline =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'del'; children: Inline[] }
  | { type: 'link'; href: string; kind: 'web' | 'file' | 'plain'; children: Inline[] }

export type ListItem = {
  children: Inline[]
  nested?: Block[]
}

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: Inline[] }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'code'; lang: string; value: string }
  | { type: 'quote'; blocks: Block[] }
  | { type: 'list'; ordered: boolean; items: ListItem[] }
  | { type: 'hr' }

const HEADING_RE = /^(#{1,6})\s+(.*)$/
const FENCE_RE = /^\s*(`{3,}|~{3,})([^`]*)$/
const HR_RE = /^\s*(?:-\s*){3,}$|^\s*(?:\*\s*){3,}$|^\s*(?:_\s*){3,}$/
const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
const QUOTE_RE = /^\s*>\s?(.*)$/

const isWordChar = (ch: string | undefined) => !!ch && /[A-Za-z0-9_]/.test(ch)

function linkKind(href: string): 'web' | 'file' | 'plain' {
  const lower = href.trim().toLowerCase()
  if (lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('mailto:')) return 'web'
  if (lower.startsWith('file://')) return 'file'
  return 'plain'
}

/** Parses inline markdown (code, links, bold, italic, strikethrough) using linear scanning. */
export function parseInline(input: string): Inline[] {
  const out: Inline[] = []
  let buf = ''
  const flush = () => {
    if (buf) {
      out.push({ type: 'text', value: buf })
      buf = ''
    }
  }
  const n = input.length
  let i = 0
  while (i < n) {
    const ch = input[i]

    // Escaped punctuation
    if (ch === '\\' && i + 1 < n && /[\\`*_{}[\]()#+\-.!~>]/.test(input[i + 1])) {
      buf += input[i + 1]
      i += 2
      continue
    }

    // Inline code span (supports single or multi-backtick delimiters)
    if (ch === '`') {
      let tickEnd = i
      while (tickEnd < n && input[tickEnd] === '`') tickEnd++
      const tick = input.slice(i, tickEnd)
      const close = input.indexOf(tick, tickEnd)
      if (close !== -1) {
        let code = input.slice(tickEnd, close)
        if (code.length >= 2 && code.startsWith(' ') && code.endsWith(' ') && code.trim().length > 0) {
          code = code.slice(1, -1)
        }
        flush()
        out.push({ type: 'code', value: code })
        i = close + tick.length
        continue
      }
      buf += tick
      i = tickEnd
      continue
    }

    // Link: [label](url)
    if (ch === '[') {
      let depth = 1
      let j = i + 1
      while (j < n && depth > 0) {
        if (input[j] === '\\') {
          j += 2
          continue
        }
        if (input[j] === '[') depth++
        else if (input[j] === ']') depth--
        j++
      }
      if (depth === 0 && input[j] === '(') {
        let pDepth = 1
        let k = j + 1
        while (k < n && pDepth > 0) {
          if (input[k] === '(') pDepth++
          else if (input[k] === ')') pDepth--
          k++
        }
        if (pDepth === 0) {
          const label = input.slice(i + 1, j - 1)
          const href = input.slice(j + 1, k - 1).trim()
          if (href) {
            flush()
            out.push({ type: 'link', href, kind: linkKind(href), children: parseInline(label) })
            i = k
            continue
          }
        }
      }
    }

    // Bold (** or __) and strikethrough (~~)
    if ((ch === '*' || ch === '_' || ch === '~') && input[i + 1] === ch) {
      const marker = ch + ch
      const prev = i > 0 ? input[i - 1] : undefined
      const afterOpen = input[i + 2]
      const canOpen = afterOpen !== undefined && !/\s/.test(afterOpen) && (ch !== '_' || !isWordChar(prev))
      if (canOpen) {
        let close = input.indexOf(marker, i + 2)
        while (close !== -1) {
          const beforeClose = input[close - 1]
          const afterClose = input[close + 2]
          const canClose = beforeClose !== undefined && !/\s/.test(beforeClose) && (ch !== '_' || !isWordChar(afterClose))
          if (canClose) break
          close = input.indexOf(marker, close + 1)
        }
        if (close !== -1 && close > i + 2) {
          flush()
          const inner = parseInline(input.slice(i + 2, close))
          out.push(ch === '~' ? { type: 'del', children: inner } : { type: 'strong', children: inner })
          i = close + 2
          continue
        }
      }
    }

    // Italic (* or _)
    if (ch === '*' || ch === '_') {
      const prev = i > 0 ? input[i - 1] : undefined
      const afterOpen = input[i + 1]
      const canOpen = afterOpen !== undefined && !/\s/.test(afterOpen) && afterOpen !== ch && (ch !== '_' || !isWordChar(prev))
      if (canOpen) {
        let matched = false
        let close = i + 2
        while (close < n) {
          const pos = input.indexOf(ch, close)
          if (pos === -1) break
          const beforeClose = input[pos - 1]
          const afterClose = input[pos + 1]
          if (
            beforeClose !== undefined &&
            !/\s/.test(beforeClose) &&
            beforeClose !== '\\' &&
            (ch !== '_' || !isWordChar(afterClose))
          ) {
            flush()
            out.push({ type: 'em', children: parseInline(input.slice(i + 1, pos)) })
            i = pos + 1
            matched = true
            break
          }
          close = pos + 1
        }
        if (matched) continue
      }
    }

    buf += ch
    i++
  }
  flush()
  return out
}

function isBlockStart(line: string): boolean {
  return (
    FENCE_RE.test(line) ||
    HEADING_RE.test(line) ||
    HR_RE.test(line) ||
    LIST_RE.test(line) ||
    QUOTE_RE.test(line)
  )
}

/** Parses markdown text into safe block/inline nodes without emitting raw HTML. */
export function parseMarkdown(input: string): Block[] {
  const lines = input.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }

    // Fenced code block
    const fence = FENCE_RE.exec(line)
    if (fence) {
      const marker = fence[1]
      const lang = fence[2].trim()
      const codeLines: string[] = []
      i++
      const closeRe = new RegExp(`^\\s*${marker[0]}{${marker.length},}\\s*$`)
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++
      blocks.push({ type: 'code', lang, value: codeLines.join('\n') })
      continue
    }

    // Heading
    const heading = HEADING_RE.exec(line)
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        children: parseInline(heading[2].trim()),
      })
      i++
      continue
    }

    // Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    // Blockquote
    if (QUOTE_RE.test(line)) {
      const quoteLines: string[] = []
      while (i < lines.length) {
        const q = QUOTE_RE.exec(lines[i])
        if (!q) break
        quoteLines.push(q[1])
        i++
      }
      blocks.push({ type: 'quote', blocks: parseMarkdown(quoteLines.join('\n')) })
      continue
    }

    // List (supports nested indented items)
    const listStart = LIST_RE.exec(line)
    if (listStart) {
      const baseIndent = listStart[1].length
      const ordered = /\d/.test(listStart[2])
      const items: ListItem[] = []
      while (i < lines.length) {
        const m = LIST_RE.exec(lines[i])
        if (!m) break
        const indent = m[1].length
        const itemOrdered = /\d/.test(m[2])
        if (indent < baseIndent || (indent === baseIndent && itemOrdered !== ordered)) break
        if (indent > baseIndent && items.length > 0) {
          const nestedLines: string[] = []
          while (i < lines.length) {
            const cur = lines[i]
            if (!cur.trim()) {
              nestedLines.push('')
              i++
              continue
            }
            const curIndent = cur.match(/^\s*/)?.[0].length ?? 0
            if (curIndent <= baseIndent) break
            nestedLines.push(cur.slice(Math.min(indent, curIndent)))
            i++
          }
          items[items.length - 1].nested = parseMarkdown(nestedLines.join('\n'))
          continue
        }
        items.push({ children: parseInline(m[3]) })
        i++
      }
      blocks.push({ type: 'list', ordered, items })
      continue
    }

    // Paragraph (joins consecutive non-block lines)
    const para: string[] = [line]
    i++
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      para.push(lines[i])
      i++
    }
    blocks.push({ type: 'paragraph', children: parseInline(para.join('\n')) })
  }

  return blocks
}
