// Shared by server and client: no Node imports here.
export type Tokens = Record<string, string>
export type Palette = { id: string; base: 'dark' | 'light'; tokens: Tokens }
export type Theme = {
  mode: 'system' | 'dark' | 'light'
  dark: Palette
  light: Palette
}

// Used when Orca shows its built-in theme (no plugin theme selected) or the
// profile cannot be read.
export const fallback: Theme = {
  mode: 'system',
  dark: {
    id: 'orca-default-dark',
    base: 'dark',
    tokens: {
      '--background': '#0f1013',
      '--foreground': '#ececef',
      '--card': '#17181c',
      '--popover': '#1b1c21',
      '--primary': '#ececef',
      '--primary-foreground': '#0f1013',
      '--secondary': '#25262c',
      '--muted': '#202127',
      '--muted-foreground': '#a1a1aa',
      '--accent': '#2a2b31',
      '--accent-foreground': '#f4f4f5',
      '--border': '#33343b',
      '--input': '#1d1e23',
      '--ring': '#a1a1aa',
      '--sidebar': '#131418',
      '--sidebar-foreground': '#e4e4e7',
      '--sidebar-accent': '#26272d',
      '--sidebar-border': '#2e2f36',
    },
  },
  light: {
    id: 'orca-default-light',
    base: 'light',
    tokens: {
      '--background': '#ffffff',
      '--foreground': '#18181b',
      '--card': '#fafafa',
      '--popover': '#ffffff',
      '--primary': '#18181b',
      '--primary-foreground': '#fafafa',
      '--secondary': '#f4f4f5',
      '--muted': '#f4f4f5',
      '--muted-foreground': '#71717a',
      '--accent': '#ececee',
      '--accent-foreground': '#18181b',
      '--border': '#e4e4e7',
      '--input': '#e4e4e7',
      '--ring': '#71717a',
      '--sidebar': '#f7f7f8',
      '--sidebar-foreground': '#27272a',
      '--sidebar-accent': '#ececee',
      '--sidebar-border': '#e4e4e7',
    },
  },
}
