import test from 'node:test'
import assert from 'node:assert/strict'
import { parseInline, parseMarkdown } from '../src/markdown.ts'

test('markdown: cabeçalhos, listas com negrito, links file:// e código inline', () => {
  const md = [
    'Pronto — resumo.',
    '',
    '### Alterações',
    '- **[usage.ts](file:///E:/projects/orca-office/src/usage.ts)**: `chipLabel()` atualizado.',
    '- Veja [docs](https://example.com) e `foo_bar_baz`.',
  ].join('\n')

  const blocks = parseMarkdown(md)
  assert.equal(blocks.length, 3)
  assert.deepEqual(blocks[0], { type: 'paragraph', children: [{ type: 'text', value: 'Pronto — resumo.' }] })
  assert.deepEqual(blocks[1], { type: 'heading', level: 3, children: [{ type: 'text', value: 'Alterações' }] })
  assert.equal(blocks[2].type, 'list')
  if (blocks[2].type === 'list') {
    assert.equal(blocks[2].ordered, false)
    assert.equal(blocks[2].items.length, 2)
    assert.deepEqual(blocks[2].items[0].children, [
      {
        type: 'strong',
        children: [
          {
            type: 'link',
            href: 'file:///E:/projects/orca-office/src/usage.ts',
            kind: 'file',
            children: [{ type: 'text', value: 'usage.ts' }],
          },
        ],
      },
      { type: 'text', value: ': ' },
      { type: 'code', value: 'chipLabel()' },
      { type: 'text', value: ' atualizado.' },
    ])
  }
})

test('markdown: blocos de código cercados, citação e lista aninhada', () => {
  const md = [
    '```ts',
    'const x = **não é negrito**',
    '```',
    '',
    '> Nota *importante*',
    '',
    '1. Primeiro',
    '  - Filho',
    '2. Segundo',
  ].join('\n')

  const blocks = parseMarkdown(md)
  assert.equal(blocks.length, 3)
  assert.deepEqual(blocks[0], { type: 'code', lang: 'ts', value: 'const x = **não é negrito**' })
  assert.deepEqual(blocks[1], {
    type: 'quote',
    blocks: [
      {
        type: 'paragraph',
        children: [
          { type: 'text', value: 'Nota ' },
          { type: 'em', children: [{ type: 'text', value: 'importante' }] },
        ],
      },
    ],
  })
  assert.equal(blocks[2].type, 'list')
  if (blocks[2].type === 'list') {
    assert.equal(blocks[2].ordered, true)
    assert.equal(blocks[2].items.length, 2)
    assert.equal(blocks[2].items[0].nested?.length, 1)
    assert.equal(blocks[2].items[0].nested?.[0].type, 'list')
  }
})

test('markdown: não cria links perigosos e preserva sublinhados dentro de identificadores', () => {
  assert.deepEqual(parseInline('snake_case_name e _itálico_'), [
    { type: 'text', value: 'snake_case_name e ' },
    { type: 'em', children: [{ type: 'text', value: 'itálico' }] },
  ])
  assert.deepEqual(parseInline('[clique](javascript:alert(1))'), [
    {
      type: 'link',
      href: 'javascript:alert(1)',
      kind: 'plain',
      children: [{ type: 'text', value: 'clique' }],
    },
  ])
})

test('markdown: bloco de código não fechado não quebra e preserva conteúdo', () => {
  const blocks = parseMarkdown('```js\nconsole.log(1)')
  assert.deepEqual(blocks, [{ type: 'code', lang: 'js', value: 'console.log(1)' }])
})
