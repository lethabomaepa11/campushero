<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { listItems, logItem, issueReceipt, handover, removeReturned, logSample, samples, sampleOnly } from '$lib/desk'
  import type { DeskItem, Stage } from '$lib/desk'

  type Action = 'claim' | 'replace' | 'collect' | 'remove'
  let items = $state<DeskItem[]>([])
  let ready = $state(false)
  let busy = $state(false)
  let error = $state('')
  let notice = $state('')
  let filter = $state<Stage | 'all'>('all')
  let title = $state('')
  let area = $state('')
  let sampleKey = $state('')
  let action = $state<Action | null>(null)
  let selected = $state('')
  let proof = $state(false)
  let input = $state('')
  let ticket = $state('')
  let ticketTitle = $state('')
  const names = { found: 'At the desk', held: 'Awaiting pickup', returned: 'Collected' }
  const visible = $derived(filter === 'all' ? items : items.filter(item => item.stage === filter))

  async function reload() {
    try {
      if (!window.isSecureContext || !window.crypto?.subtle) {
        throw new Error('This desk requires HTTPS or localhost.')
      }
      items = await listItems()
      ready = true
    } catch (e) {
      ready = false
      error = e instanceof Error ? e.message : 'This browser does not allow local storage.'
    }
  }
  onMount(() => {
    void reload()
    const onFocus = () => { if (!busy) void reload() }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  })
  function cancel() {
    action = null
    selected = ''
    proof = false
    input = ''
  }
  async function start(item: DeskItem, next: Action) {
    cancel()
    ticket = ''
    error = ''
    notice = ''
    selected = item.id
    action = next
    await tick()
    const form = document.getElementById('item-action')
    form?.querySelector<HTMLInputElement>('input')?.focus()
    if (next === 'remove') form?.querySelector<HTMLElement>('button[type="button"]')?.focus()
  }
  async function run(operation: () => Promise<void>) {
    if (busy || !ready) return
    busy = true
    error = ''
    notice = ''
    try { await operation() }
    catch (e) { error = e instanceof Error ? e.message : 'Could not save this change.' }
    finally { await reload(); busy = false }
  }
  function add(event: SubmitEvent) {
    event.preventDefault()
    void run(async () => {
      if (sampleOnly) await logSample(sampleKey)
      else await logItem(title, area)
      sampleKey = ''
      title = ''
      area = ''
      filter = 'all'
      notice = 'Item added to the register.'
    })
  }
  function confirm(event: SubmitEvent, item: DeskItem) {
    event.preventDefault()
    const decision = action
    void run(async () => {
      switch (decision) {
        case 'claim':
        case 'replace':
          if (!proof) throw new Error('Check ownership in person first.')
          ticket = await issueReceipt(item.id, decision === 'replace')
          ticketTitle = item.title
          notice = 'Receipt issued.'
          break
        case 'collect':
          await handover(item.id, input)
          notice = 'Collection confirmed.'
          break
        case 'remove':
          await removeReturned(item.id)
          notice = 'Completed record removed.'
          break
        default: return
      }
      cancel()
    })
  }
</script>

<svelte:head>
  <title>CampusHero · Lost property desk</title>
  <meta name="description" content="A single-device register for logging found property and confirming campus collections." />
  {#if sampleOnly}<meta name="robots" content="noindex, nofollow" />{/if}
</svelte:head>

<main class="desk">
  <header><span class="wordmark">Campus<span>Hero</span></span><span class="tag">Lost &amp; found</span></header>

  <section class="intro">
    <p class="eyebrow">{sampleOnly ? "PUBLIC TEST / SYNTHETIC ITEMS ONLY" : "CAMPUS SERVICES / SINGLE-DEVICE DESK"}</p>
    <h1>Lost property desk</h1>
    <p>Log what came in, check ownership in person, and match the private receipt at pickup.</p>
  </section>
  {#if sampleOnly}
    <aside class="privacy"><strong>Practice only.</strong> This test offers preset, imaginary items and does not accept real reports, names, or contact details. Practice state stays in this browser. There is no connection to a university or an actual campus desk.</aside>
  {:else}
  <aside class="privacy"><strong>Only on this device.</strong> Use a managed desk browser. Records are not shared or backed up. Clearing browser data erases them. Don’t enter names, student numbers, contact details or identifying marks.</aside>
  {/if}

  <section class="box" aria-labelledby="log-title">
    <h2 id="log-title">Log a found item</h2>
    <form class="intake" class:sampleOnly onsubmit={add}>
      {#if sampleOnly}
        <label>Practice item
          <select bind:value={sampleKey} required disabled={!ready || busy}>
            <option value="">Choose a preset item</option>
            {#each samples as sample (sample.key)}
              <option value={sample.key}>{sample.title} · {sample.area}</option>
            {/each}
          </select>
        </label>
      {:else}
      <label>Item description <input bind:value={title} maxlength="70" placeholder="e.g. Navy water bottle" required disabled={!ready || busy} /></label>
      <label>Found near <input bind:value={area} maxlength="70" placeholder="e.g. Library foyer" required disabled={!ready || busy} /></label>
      {/if}
      <button disabled={!ready || busy}>Add to register</button>
    </form>
  </section>
  <p class:error={error} role="alert">{error}</p>
  <p role="status">{notice}</p>

  {#if ticket}
    <section class="receipt" aria-label="Private collection receipt">
      <p class="eyebrow">PRIVATE COLLECTION RECEIPT</p><h2>{ticketTitle}</h2>
      <p>Give this receipt to the claimant now. Only its fingerprint is stored; the code won’t appear again.</p>
      <output>{ticket}</output><button class="secondary" onclick={() => ticket = ''}>Hide receipt</button>
    </section>
  {/if}

  <section class="register" aria-labelledby="register-title">
    <div class="register-head">
      <h2 id="register-title">Desk register</h2>
      <label>Show <select bind:value={filter} onchange={cancel} disabled={!ready || busy}>
        <option value="all">All items</option>
        <option value="found">At the desk</option>
        <option value="held">Awaiting pickup</option>
        <option value="returned">Collected</option>
      </select></label>
    </div>
    {#if !ready}<p>{error ? 'The register is unavailable.' : 'Waiting for this device’s register…'}</p>
    {:else if !visible.length}<div class="empty">{items.length ? 'No items in this view.' : 'The desk is clear. Add a found item to start.'}</div>
    {/if}
    {#each visible as item (item.id)}
      <article>
        <div class="info">
          <span class={['badge', item.stage]}>{names[item.stage]}</span>
          <h3>{item.title}</h3>
          <p>{item.area} · Logged {new Date(item.foundAt).toLocaleDateString()}</p>
        </div>
        <div class="actions">
          {#if item.stage === 'found'}
            <button disabled={busy} onclick={() => start(item, 'claim')}>Record claim</button>
          {:else if item.stage === 'held'}
            <button disabled={busy} onclick={() => start(item, 'collect')}>Confirm pickup</button>
            <button class="secondary" disabled={busy} onclick={() => start(item, 'replace')}>Replace receipt</button>
          {:else}
            <button class="secondary" disabled={busy} onclick={() => start(item, 'remove')}>Remove record</button>
          {/if}
        </div>
        {#if selected === item.id && action}
          <form id="item-action" class="confirm" onsubmit={(event) => confirm(event, item)}>
            {#if action === 'claim' || action === 'replace'}
              <p>{action === 'replace' ? 'Replacing this receipt invalidates the old one. Recheck ownership first.' : 'Ask the claimant for a distinguishing feature not shown in the listing. Do not record their answer.'}</p>
              <label class="check"><input type="checkbox" bind:checked={proof} required disabled={busy} /> {sampleOnly ? "Simulate checking ownership in person" : "I checked ownership in person"}</label>
            {:else if action === 'collect'}
              <label>Collection receipt <input bind:value={input} required maxlength="24" autocomplete="off" spellcheck="false" disabled={busy} /></label>
            {:else}
              <p>Remove this completed entry from this device? This cannot be undone.</p>
            {/if}
            <div class="actions">
              <button disabled={busy || ((action === 'claim' || action === 'replace') && !proof)}>{action === 'collect' ? 'Complete handover' : action === 'remove' ? 'Permanently remove' : 'Issue private receipt'}</button>
              <button type="button" class="secondary" onclick={cancel} disabled={busy}>Cancel</button>
            </div>
          </form>
        {/if}
      </article>
    {/each}
  </section>
</main>

<style>
:global(body){margin:0;background:#f5f6fa;color:#18213d;font-family:system-ui,sans-serif}
.desk{max-width:960px;margin:0 auto;padding:0 24px 64px}
.desk header,.register-head,.actions{display:flex;align-items:center;gap:12px}
.desk header{justify-content:space-between;padding:22px 0;border-bottom:1px solid #d9dfec}
.wordmark{font-weight:850;font-size:1.42rem}
.wordmark span{color:#4656be}
.tag,.badge{font-size:.78rem;font-weight:700;padding:5px 10px;border-radius:20px;background:#e2e6f5}
.intro{padding:38px 0 22px}
.eyebrow{font-size:.7rem;letter-spacing:.13em;font-weight:800;color:#4756a0}
.desk h1{font-size:clamp(2.2rem,6vw,3.4rem);line-height:1.1;letter-spacing:-.055em;font-weight:800;margin:6px 0 12px}
.desk p{line-height:1.55}
.desk h2{font-size:1.3rem;letter-spacing:-.03em;font-weight:760}
.desk h3{font-size:1.12rem;font-weight:700;margin:8px 0 2px}
.privacy,.empty,.receipt,.box,.desk article{border-radius:14px;padding:18px 20px}
.privacy{background:#e8edf9;color:#2d3d63;font-size:.9rem}
.box,.desk article{border:1px solid #dce1ef;background:white}
.box,.register,.receipt{margin-top:24px}
.intake{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:12px;margin-top:12px}
 .intake.sampleOnly{grid-template-columns:1fr auto}
.desk label{display:grid;gap:5px;font-weight:650;font-size:.9rem}
.desk input:not([type=checkbox]),.desk select{box-sizing:border-box;width:100%;border:1px solid #8792ae;border-radius:8px;background:white;padding:9px 10px;color:#18213d}
.desk button{background:#3948a1;color:white;border-radius:8px;padding:10px 14px;font-weight:650;cursor:pointer}
.desk button.secondary{background:#eef0f7;color:#263761}
.desk button:disabled{opacity:.55;cursor:not-allowed}
:focus-visible{outline:3px solid #526ab8;outline-offset:2px}
.register-head{justify-content:space-between;margin-bottom:12px}
.empty{border:1px dashed #9da7bf}
.desk article{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:9px 0}
.info{margin-right:auto}
.actions{flex-wrap:wrap}
.badge.held,.receipt{background:#fff0ce;color:#694b0d}
.badge.returned{background:#d9eee4;color:#24503a}
.desk output{display:block;font-family:monospace;font-size:clamp(.95rem,4vw,1.6rem);font-weight:700;margin:12px 0;user-select:all}
.confirm{flex:1 0 100%;border-top:1px solid #dce1ef;padding-top:12px}
.confirm .actions{margin-top:10px}
.check{display:flex;align-items:center;gap:8px}
.error{color:#912a2a;background:#fff0ed;padding:10px}
.desk [role=status]{color:#255242;margin-top:8px}
@media(max-width:620px){.desk{padding:0 14px 40px}
.intake,.intake.sampleOnly{grid-template-columns:1fr}
.desk article{align-items:start}
.intro{padding-top:26px}}

p[role="alert"]:empty,p[role="status"]:empty{margin:0}
</style>
