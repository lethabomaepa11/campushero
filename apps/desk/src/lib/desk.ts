export const sampleOnly = import.meta.env.VITE_DESK_SAMPLE_ONLY === 'true'
export const samples = [
  { key: 'bottle', title: 'Synthetic blue bottle', area: 'Practice hall' },
  { key: 'notebook', title: 'Synthetic green notebook', area: 'Training library' },
  { key: 'umbrella', title: 'Synthetic purple umbrella', area: 'Sample student centre' }
] as const

export async function logSample(key: string) {
  const sample = samples.find(item => item.key === key)
  if (!sample) throw new Error('Choose one of the practice items.')
  await logItem(sample.title, sample.area)
}

export type Stage = 'found' | 'held' | 'returned'
export interface DeskItem { id: string; title: string; area: string; stage: Stage; foundAt: number; heldAt?: number; returnedAt?: number; receiptHash?: string }
let database: Promise<IDBDatabase> | undefined
function db() {
  if (!database) database = new Promise((resolve, reject) => {
    const q = indexedDB.open(sampleOnly ? 'campushero-desk-synthetic' : 'campushero-desk', 1)
    q.onupgradeneeded = () => q.result.createObjectStore('items', { keyPath:'id' })
    q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); database = undefined }; resolve(q.result) }
    q.onerror = () => { database = undefined; reject(new Error('This browser cannot open the desk register.')) }
  })
  return database
}
export async function listItems(): Promise<DeskItem[]> {
  const conn = await db()
  return new Promise((resolve,reject) => {
    const q = conn.transaction('items','readonly').objectStore('items').getAll()
    q.onsuccess = () => resolve((q.result as DeskItem[]).sort((a,b) => b.foundAt-a.foundAt || a.id.localeCompare(b.id)))
    q.onerror = () => reject(new Error('Unable to read this register.'))
  })
}
// Read/check/write in ONE IndexedDB write transaction: stale tabs cannot replace newer state.
async function change(id: string, apply: (item?:DeskItem) => DeskItem | null): Promise<void> {
  const conn = await db()
  return new Promise((resolve,reject) => {
    const tx = conn.transaction('items','readwrite')
    const store = tx.objectStore('items'); let reason: unknown
    const q = store.get(id)
    q.onsuccess = () => { try { const next = apply(q.result); if(next) store.put(next); else store.delete(id) } catch(e) {reason=e;tx.abort()} }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(reason || new Error('Unable to save. No change was made.'))
  })
}
export async function logItem(title: string, area: string) {
  title=title.trim();area=area.trim()
  if (sampleOnly && !samples.some(sample => sample.title === title && sample.area === area)) {
    throw new Error('This public test uses sample items only.')
  }
  if(!title || title.length>70 || !area || area.length>70) throw new Error('Use 1–70 characters in each field.')
  const id=crypto.randomUUID()
  await change(id, item => { if(item) throw new Error('Please try again.'); return {id,title,area,stage:'found',foundAt:Date.now()} })
}
function assertStage(item:DeskItem | undefined,stage:Stage): asserts item is DeskItem {
  if(item?.stage!==stage) throw new Error('This item changed. Check the register and try again.')
}
async function hash(value:string) {
  const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value.toUpperCase().replace(/[\s-]/g,'')))
  return Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function issueReceipt(id:string,replace=false) {
  const bytes=crypto.getRandomValues(new Uint8Array(10))
  const raw=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase()
  const receipt=raw.match(/.{4}/g)!.join('-')
  const receiptHash=await hash(raw)
  await change(id,item=>{assertStage(item,replace?'held':'found'); return {...item,stage:'held',heldAt:Date.now(),receiptHash} })
  return receipt
}
export async function handover(id:string,receipt:string) {
  if(!/^[A-F0-9]{20}$/.test(receipt.toUpperCase().replace(/[\s-]/g,''))) throw new Error('Enter the full collection receipt.')
  const candidate=await hash(receipt)
  await change(id,item=>{assertStage(item,'held');if(item.receiptHash!==candidate) throw new Error('Receipt does not match. The item is still held.')
    const {receiptHash:_,...rest}=item;return {...rest,stage:'returned',returnedAt:Date.now()} })
}
export async function removeReturned(id:string) {await change(id,item=>{assertStage(item,'returned'); return null})}
