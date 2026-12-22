// Только чтение черновиков ПК. Локальный допуск нужен лишь для предварительного просмотра.
import {getCliClient} from 'sanity/cli'
import fields from '../localization/fields.ts'
import queries from '../localization/queries.ts'
import {readFileSync, writeFileSync, renameSync, mkdirSync, existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const {inspect, review, readiness} = fields
const client = getCliClient({
  projectId: 'if6dzz62',
  dataset: 'staging',
  apiVersion: '2025-02-19',
  useCdn: false,
})
async function run() {
  assert.equal(client.config().dataset, 'staging')
  const ids = new Set(
    await client.fetch('*[_id in path("drafts.**")]._id', {}, {perspective: 'raw'}),
  )
  const pc = await client.fetch(queries.pcQuery, {}, {perspective: 'drafts'})
  assert.ok(pc.length && pc.every((d) => ids.has('drafts.' + d._id)))
  const local = JSON.parse(readFileSync('../kondor-pc-front/.local/cms-rehearsal.json', 'utf8'))
  const devices = local.devices
  const simulation = Object.fromEntries(devices.map((d) => [d._id, local.simulation[d._id]]))
  let count = 0
  for (const doc of pc) {
    const state = inspect(doc)
    if (state.errors.length || state.missing.length) {
      console.log(doc._id, state.missing.slice(0, 2))
      continue
    }
    simulation[doc._id] = review(doc, 'approved')
    count += state.translations.length
  }
  const preview = pc.map((d) => ({...d, ru: {...d.ru, ...simulation[d._id]}}))
  const rows = readiness([...preview, ...devices], simulation)
  console.log(
    'PC',
    pc.length,
    'RU',
    count,
    'blocked',
    rows
      .filter((r) => !r.ready)
      .map((r) => [r.type, r.missing[0]])
      .slice(0, 6),
  )
  const dir = resolve('../.tools/ru-stage/kondor-pc-front/.local')
  mkdirSync(dir, {recursive: true})
  const file = resolve(dir, 'cms-rehearsal.json')
  const temp = file + '.' + process.pid + '.tmp'
  const bytes = JSON.stringify({format: 'local-rehearsal-v1', pc, devices, simulation})
  if (existsSync(file) && readFileSync(file, 'utf8') === bytes) return
  writeFileSync(temp, bytes, {
    flag: 'wx',
  })
  renameSync(temp, file)
  console.log(new Date().toISOString(), 'Снимок обновлён')
}
async function watch() {
  const query = '*[_id in path("drafts.**")]'
  let version = ''
  let timer
  let busy = false
  let pending = false
  async function update() {
    if (busy) {
      pending = true
      return
    }
    busy = true
    try {
      const revs = await client.fetch(query + ' | order(_id asc)._rev', {}, {perspective: 'raw'})
      const next = JSON.stringify(revs)
      if (next !== version) {
        await run()
        version = next
      }
    } catch (e) {
      console.error('Ошибка чтения staging', e.statusCode)
      pending = true
    } finally {
      busy = false
      if (pending) {
        pending = false
        schedule(3500)
      }
    }
  }
  function schedule(ms = 1500) {
    clearTimeout(timer)
    timer = setTimeout(update, ms)
  }
  function listen() {
    client.listen(query, {}, {includeResult: false, visibility: 'query'}).subscribe({
      next: () => schedule(),
      error: () => setTimeout(listen, 30000),
    })
  }
  listen()
  setInterval(() => schedule(0), 60000)
  await update()
}
;(process.env.KONDOR_STAGE_WATCH === '1' ? watch() : run()).catch((e) => {
  console.error(e.message.slice(0, 180))
  process.exitCode = 1
})
