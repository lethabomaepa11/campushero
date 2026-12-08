import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.env.DESK_TEST_URL || 'http://127.0.0.1:3074')
const sampleMode = process.env.DESK_TEST_SAMPLE_ONLY === '1'
const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
const isCampusPages = base.href === 'https://lethabomaepa11.github.io/campushero/'
if (!isLoopback && !(sampleMode && isCampusPages)) throw Error('Only loopback and the exact synthetic CampusHero Pages address are allowed')

const browser = await chromium.launch({
  headless: true,
  ...(process.env.EDGE_PATH ? { executablePath: process.env.EDGE_PATH } : {})
})
const receiptPattern = /^[A-F0-9]{4}(-[A-F0-9]{4}){4}$/
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const outside = []
  await context.route('**/*', route => {
    if (route.request().method() === 'GET' && new URL(route.request().url()).origin === base.origin) return route.continue()
    outside.push(route.request().url())
    return route.abort()
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const click = (text, tab = page) => tab.getByRole('button', { name: text, exact: true }).click()
  const has = (text, tab = page) => tab.getByText(text, { exact: true }).first().waitFor()
  const empty = 'The desk is clear. Add a found item to start.'
  await page.goto(base.href)
  await has(empty)
  if (sampleMode) {
    await has('PUBLIC TEST / SYNTHETIC ITEMS ONLY')
    assert.equal(await page.getByLabel('Item description').count(), 0)
    assert.equal(await page.getByLabel('Found near').count(), 0)
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow')
    await page.getByLabel('Practice item').selectOption('bottle')
  } else {
    await page.getByLabel('Item description').fill('Synthetic blue bottle')
    await page.getByLabel('Found near').fill('Practice hall')
  }
  const ownershipLabel = sampleMode ? 'Simulate checking ownership in person' : 'I checked ownership in person'
  await click('Add to register')
  await has('Synthetic blue bottle')
  await page.reload()
  await has('Synthetic blue bottle')

  const stale = await context.newPage()
  stale.on('pageerror', error => errors.push(error.message))
  await stale.goto(base.href)
  await click('Record claim', stale)
  await stale.getByLabel(ownershipLabel).check()

  await click('Record claim')
  assert(await page.getByRole('button', { name: 'Issue private receipt' }).isDisabled())
  await page.getByLabel(ownershipLabel).check()
  await click('Issue private receipt')
  const receipt1 = await page.locator('output').innerText()
  assert.match(receipt1, receiptPattern)
  await click('Hide receipt')

  await click('Issue private receipt', stale)
  await has('This item changed. Check the register and try again.', stale)
  assert.equal(await stale.locator('output').count(), 0)
  await stale.close()

  await click('Replace receipt')
  await page.getByLabel(ownershipLabel).check()
  await click('Issue private receipt')
  const receipt2 = await page.locator('output').innerText()
  assert.match(receipt2, receiptPattern)
  assert.notEqual(receipt1, receipt2)
  await page.reload()
  await page.getByRole('button', { name: 'Confirm pickup' }).waitFor()
  assert.equal(await page.locator('output').count(), 0)

  await click('Confirm pickup')
  const receipt = page.getByLabel('Collection receipt', { exact: true })
  await receipt.fill(receipt1)
  await click('Complete handover')
  await has('Receipt does not match. The item is still held.')
  await receipt.fill(receipt2.toLowerCase())
  await click('Complete handover')
  await has('Collection confirmed.')
  await page.reload()
  await page.getByRole('button', { name: 'Remove record' }).waitFor()

  await page.getByRole('region', { name: 'Desk register' }).getByRole('combobox').selectOption('found')
  await has('No items in this view.')
  await page.getByRole('region', { name: 'Desk register' }).getByRole('combobox').selectOption('returned')
  await click('Remove record')
  await click('Cancel')
  await has('Synthetic blue bottle')
  await click('Remove record')
  await click('Permanently remove')
  await has(empty)
  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  console.log('PASS: mobile intake, persistence, stale-tab refusal, checked claim, replacement, old receipt rejected, handover, filter and deletion. No external requests or page errors.')
} finally {
  await browser.close()
}
