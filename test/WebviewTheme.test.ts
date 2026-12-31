import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import {
  createWebviewTheme,
  defaultStyles,
  defaultTheme,
  getCanvasScript,
  getDefaultStyleScript,
  getThemeScript,
  parseThemeColors,
} from '../src/host/WebviewTheme.ts'

// Shape of the CSS that Lvce Editor creates for a color theme.
const createCss = (colors: Record<string, string>): string => {
  const rules = Object.entries(colors).map(([name, value]) => `  --${name}: ${value};`)
  return `:root {\n${rules.join('\n')}\n}\n\n.Comment { color: #6E7573 }\n\n`
}

const slime = createCss({
  EditorBackGround: '#1e2324',
  InputBoxBackground: 'rgb(36, 41, 42)',
  MainBackground: '#1e2324',
  SideBarBackground: '#1b2020',
  SplitButtonBackground: '#2f6260',
  WorkbenchForeground: '#9ca2a0',
})

test('maps the colors of a Lvce theme to VS Code variables', () => {
  const theme = createWebviewTheme({ css: slime, id: 'slime' })
  assert.equal(theme.id, 'slime')
  assert.equal(theme.kind, 2)
  assert.equal(theme.variables['editor-background'], '#1e2324')
  assert.equal(theme.variables['sideBar-background'], '#1b2020')
  assert.equal(theme.variables['input-background'], 'rgb(36, 41, 42)')
  assert.equal(theme.variables.foreground, '#9ca2a0')
  // Not defined by the theme, but must fit its button background.
  assert.equal(theme.variables['button-background'], '#2f6260')
  assert.equal(theme.variables['button-hoverBackground'], '#2f6260')
  assert.equal(theme.variables['button-foreground'], '#ffffff')
})

test('colors that the theme does not define keep the defaults of VS Code', () => {
  const { variables } = createWebviewTheme({ css: slime, id: 'slime' })
  assert.equal(variables['font-size'], '13px')
  assert.equal(variables['editorWarning-foreground'], defaultTheme.variables['editorWarning-foreground'])
  assert.deepEqual(
    Object.keys(defaultTheme.variables).filter((name) => !variables[name]),
    [],
  )
})

test('a theme with a light background is light and gets light defaults', () => {
  const theme = createWebviewTheme({
    css: createCss({ MainBackground: '#f8f9fa', SideBarBackground: '#f8f9fa' }),
    id: 'ayu',
  })
  assert.equal(theme.kind, 1)
  assert.equal(theme.variables['editor-foreground'], '#3b3b3b')
  assert.match(getThemeScript(theme), /"vscode-light"/)
  assert.doesNotMatch(getThemeScript(theme), /vscode-dark/)
  assert.equal(createWebviewTheme({ css: createCss({ MainBackground: '#fff' }), id: 'a' }).kind, 1)
  assert.equal(createWebviewTheme({ css: createCss({ MainBackground: 'rgb(250, 250, 250)' }), id: 'a' }).kind, 1)
})

test('a theme with a contrast border is a high contrast theme', () => {
  const css = createCss({ ContrastBorder: '#6fc3df', MainBackground: '#000000' })
  const theme = createWebviewTheme({ css, id: 'high-contrast' })
  assert.equal(theme.kind, 3)
  assert.equal(theme.variables.contrastBorder, '#6fc3df')
})

test('webviews get the default theme without a usable Lvce theme', () => {
  for (const theme of [undefined, { css: '', id: 'empty' }, { css: 'not css', id: 'x' }, { css: null, id: 'x' }]) {
    assert.equal(createWebviewTheme(theme as any), defaultTheme)
  }
})

test('ignores values that are not plain colors', () => {
  const css = createCss({
    A: 'url(https://example.com/a.png)',
    B: '',
    C: 'var(--D)',
    D: '#123456',
    E: 'red" + alert(1) + "',
    F: 'rgba(1, 2, 3, 0.5)',
  })
  assert.deepEqual(
    [...parseThemeColors(css)],
    [
      ['D', '#123456'],
      ['F', 'rgba(1, 2, 3, 0.5)'],
    ],
  )
})

test('the script applies the theme and escapes its name', () => {
  const id = `</script>"'\`\${1}`
  const script = getThemeScript(createWebviewTheme({ css: slime, id }))
  assert.ok(!script.includes('</script>'))
  const classes: string[] = []
  const document = {
    body: { classList: { add: (...names: string[]) => classes.push(...names) }, dataset: {} as Record<string, string> },
    documentElement: { style: { cssText: '' } },
  }
  runInNewContext(script, { document })
  assert.deepEqual(classes, ['vscode-dark'])
  assert.equal(document.body.dataset.vscodeThemeId, id)
  assert.equal(document.body.dataset.vscodeThemeKind, 'vscode-dark')
  assert.match(document.documentElement.style.cssText, /--vscode-sideBar-background: #1b2020;/)
})

test('the default styles only use variables that the theme defines', () => {
  const variables = [...defaultStyles.matchAll(/var\(--vscode-([\w-]+)/g)].map((match) => match[1])
  assert.ok(variables.includes('foreground'))
  assert.ok(variables.includes('input-background'))
  assert.ok(variables.includes('scrollbarSlider-background'))
  for (const name of new Set(variables)) {
    assert.ok(name in defaultTheme.variables, `${name} is not defined by the theme`)
  }
  assert.ok(defaultStyles.startsWith('@layer lvce-webview-defaults {'))
})

test('the default styles are linked before the extension styles', () => {
  const appended: unknown[] = []
  const document = {
    head: { append: (element: unknown) => appended.push(element) },
    documentElement: { append: () => assert.fail('the head is used') },
    createElement: (tagName: string) => {
      assert.equal(tagName, 'link')
      return {}
    },
  }
  runInNewContext(getDefaultStyleScript(), { document, location: { href: 'http://abc.localhost:1234/' }, URL })
  assert.deepEqual(appended, [{ rel: 'stylesheet', href: 'http://abc.localhost:1234/vscode-defaults.css' }])
})

test('a failing link of the default styles does not stop the script', () => {
  const document = {
    head: {
      append: () => {
        throw new Error('blocked')
      },
    },
    createElement: () => ({}),
  }
  assert.doesNotThrow(() => runInNewContext(getDefaultStyleScript(), { document, location: { href: 'http://a/' } }))
})

const transparent = 'rgba(0, 0, 0, 0)'

// Runs the script in a page with these computed styles. `background` is the
// background that the page's own style sheets give the html element.
const runCanvasScript = ({ prefersDark = false } = {}) => {
  const page = { background: transparent, bodyBackground: transparent, colorScheme: 'normal' }
  const documentElement = { style: { backgroundColor: '' } }
  const body = {}
  const document = { addEventListener: () => {}, body, documentElement, head: {}, readyState: 'loading' }
  const frames: (() => void)[] = []
  let notify = () => {}
  runInNewContext(getCanvasScript(defaultTheme), {
    document,
    getComputedStyle: (element: unknown) => ({
      backgroundColor:
        element === body ? page.bodyBackground : documentElement.style.backgroundColor || page.background,
      backgroundImage: 'none',
      colorScheme: page.colorScheme,
    }),
    matchMedia: () => ({ matches: prefersDark }),
    MutationObserver: class {
      constructor(callback: () => void) {
        notify = callback
      }
      observe() {}
      takeRecords() {}
    },
    requestAnimationFrame: (callback: () => void) => frames.push(callback),
  })
  const runFrame = (): number => {
    for (const frame of frames.splice(0)) {
      frame()
    }
    return frames.length
  }
  // The inline background of the html element after the page's styles changed.
  const change = (changes: Partial<typeof page>, update = notify): string => {
    Object.assign(page, changes)
    update()
    return documentElement.style.backgroundColor
  }
  return { change, document, runFrame }
}

const editorBackground = 'var(--vscode-editor-background)'

test('a transparent page has the background of the editor while it is dark', () => {
  const { change } = runCanvasScript()
  assert.equal(change({}), '')
  assert.equal(change({ colorScheme: 'dark' }), editorBackground)
  assert.equal(change({}), editorBackground)
  assert.equal(change({ colorScheme: 'normal' }), '')
  assert.equal(change({ colorScheme: 'light' }), '')
})

test('each frame is checked while the page loads', () => {
  const { change, document, runFrame } = runCanvasScript()
  assert.equal(change({ colorScheme: 'dark' }, runFrame), editorBackground)
  assert.equal(runFrame(), 1)
  document.readyState = 'complete'
  assert.equal(change({ colorScheme: 'normal' }, runFrame), '')
  assert.equal(runFrame(), 0)
})

test('a dark page keeps its own background', () => {
  const { change } = runCanvasScript()
  assert.equal(change({ background: 'rgb(1, 2, 3)', colorScheme: 'dark' }), '')
  assert.equal(change({ background: transparent }), editorBackground)
  assert.equal(change({ bodyBackground: 'rgb(1, 2, 3)' }), '')
})

test('a page with both color schemes is dark if dark is preferred', () => {
  assert.equal(runCanvasScript().change({ colorScheme: 'light dark' }), '')
  assert.equal(runCanvasScript({ prefersDark: true }).change({ colorScheme: 'light dark' }), editorBackground)
})

test('a dark page keeps its canvas in a light theme', () => {
  const light = createWebviewTheme({ css: createCss({ MainBackground: '#ffffff' }), id: 'light' })
  assert.equal(getCanvasScript(light), '')
})
