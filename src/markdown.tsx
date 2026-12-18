import { useMemo, type ReactNode } from 'react'
import { parseMarkdown, type Block, type Inline } from './markdown.ts'

function renderInline(nodes: Inline[], prefix: string): ReactNode[] {
  return nodes.map((node, i) => {
    const key = prefix + '-' + i
    switch (node.type) {
      case 'text':
        return node.value
      case 'code':
        return <code key={key}>{node.value}</code>
      case 'strong':
        return <strong key={key}>{renderInline(node.children, key)}</strong>
      case 'em':
        return <em key={key}>{renderInline(node.children, key)}</em>
      case 'del':
        return <del key={key}>{renderInline(node.children, key)}</del>
      case 'link':
        if (node.kind === 'web') {
          return (
            <a key={key} href={node.href} target="_blank" rel="noopener noreferrer">
              {renderInline(node.children, key)}
            </a>
          )
        }
        if (node.kind === 'file') {
          return (
            <span key={key} className="md-file" title={node.href}>
              {renderInline(node.children, key)}
            </span>
          )
        }
        return renderInline(node.children, key)
    }
  })
}

function renderBlock(block: Block, key: string): ReactNode {
  switch (block.type) {
    case 'heading': {
      const content = renderInline(block.children, key)
      if (block.level === 1) return <h1 key={key}>{content}</h1>
      if (block.level === 2) return <h2 key={key}>{content}</h2>
      if (block.level === 3) return <h3 key={key}>{content}</h3>
      return <h4 key={key}>{content}</h4>
    }
    case 'paragraph':
      return <p key={key}>{renderInline(block.children, key)}</p>
    case 'code':
      return (
        <pre key={key} data-lang={block.lang || undefined}>
          <code>{block.value}</code>
        </pre>
      )
    case 'quote':
      return <blockquote key={key}>{block.blocks.map((b, i) => renderBlock(b, key + '-' + i))}</blockquote>
    case 'hr':
      return <hr key={key} />
    case 'list': {
      const items = block.items.map((item, i) => (
        <li key={key + '-' + i}>
          {renderInline(item.children, key + '-' + i)}
          {item.nested?.map((nb, j) => renderBlock(nb, key + '-' + i + '-n' + j))}
        </li>
      ))
      return block.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>
    }
  }
}

export function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdown(text), [text])
  return <>{blocks.map((block, i) => renderBlock(block, 'b' + i))}</>
}
