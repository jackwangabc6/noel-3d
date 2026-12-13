import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

test('Public controls and dynamic panels ship in English', async () => {
  const site = new URL('../site/', import.meta.url)
  const html = await readFile(new URL('index.html', site), 'utf8')
  for (const label of ['lang="en"', 'Light Up the Tree', 'Your Name', 'Settings', 'Save Card']) {
    assert.ok(html.includes(label), label)
  }
  for (const path of await readdir(site, {recursive: true})) {
    if (/\.(html|js|css)$/.test(path)) {
      const content = await readFile(new URL(path.replaceAll('\\','/'),site), 'utf8')
      assert.doesNotMatch(content, /\p{Script=Han}/u, path)
    }
  }
})
