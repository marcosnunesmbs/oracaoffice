import test from 'node:test'
import assert from 'node:assert/strict'
import { providerKey } from '../src/provider.tsx'

test('providerKey reconhece motores conhecidos ignorando caixa e espaços', () => {
  const cases: [string, string][] = [
    ['claude', 'claude'],
    ['  Claude  ', 'claude'],
    ['claude-code', 'claude'],
    ['claude_opus', 'claude'],
    ['Anthropic', 'claude'],
    ['codex', 'codex'],
    ['codex-cli', 'codex'],
    ['codex_app', 'codex'],
    ['OpenAI', 'codex'],
    ['antigravity', 'antigravity'],
    ['google-antigravity', 'antigravity'],
    ['google_antigravity', 'antigravity'],
    ['AGY', 'antigravity'],
    ['copilot', 'copilot'],
    ['github-copilot', 'copilot'],
    ['github_copilot', 'copilot'],
    ['GitHubCopilot', 'copilot'],
    ['gemini', 'gemini'],
    ['gemini-cli', 'gemini'],
    ['gemini_pro', 'gemini'],
    ['google-gemini', 'gemini'],
    ['cursor', 'cursor'],
    ['cursor-agent', 'cursor'],
    ['cursor_cli', 'cursor'],
    ['deepseek', 'deepseek'],
    ['deepseek-r1', 'deepseek'],
    ['deepseek_coder', 'deepseek'],
    ['dsh', 'deepseek'],
  ]
  for (const [input, expected] of cases)
    assert.equal(providerKey(input), expected, `${input} -> ${expected}`)
})

test('providerKey retorna null para motores desconhecidos ou vazios', () => {
  for (const input of ['', '   ', 'Agente', 'outro-motor', 'claudette'])
    assert.equal(providerKey(input), null, `${input} deveria ser null`)
})
