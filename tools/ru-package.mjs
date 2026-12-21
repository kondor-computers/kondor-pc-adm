// Только локальный JSON. Нет клиента Sanity, токенов, HTTP или режима записи в CMS.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
import {inspect, record, pc, devices, fingerprint} from '../localization/fields.ts'

// Метки происхождения снимков. Не используются для подключения.
const projectIds = {pc: 'if6dzz62', devices: 'qmszlzqu'}
const key = (doc) => (Object.hasOwn(devices, doc._type) ? 'devices' : 'pc') + '/' + doc._id
const blocked = (id) => !id || /^(drafts|versions)\./.test(id)
const text = (entry, translation) =>
  entry.original.replace(entry.original.trim(), () => translation.trim())
const existing = (doc) => new Map(inspect(doc).translations.map((row) => [row.path, row]))
const allowed = (doc) => Object.hasOwn(pc, doc._type) || Object.hasOwn(devices, doc._type)
const fromMap = (dict, k) => (Object.hasOwn(dict, k) ? dict[k] : undefined)

export function prepare(docs, memory) {
  const result = []
  for (const doc of docs) {
    if (blocked(doc._id) || !allowed(doc)) continue
    const source = inspect(doc)
    const changes = source.translations.map((t) => {
      const original = t.original.trim()
      const current = t.value.trim()
      const manual = current === original ? fromMap(memory.overrides ?? {}, original) : undefined
      const proposal =
        manual ||
        current ||
        fromMap(memory.strings, original) ||
        (!/[а-яіїєґ]/i.test(original) ? original : '')
      return {
        path: t.path,
        source: t.original,
        before: t.value,
        after: proposal ? text(t, proposal) : '',
        sourceHash: fingerprint(t.original),
      }
    })
    const project = source.device ? 'devices' : 'pc'
    result.push({
      version: 1,
      project,
      projectId: projectIds[project],
      dataset: 'production',
      type: doc._type,
      id: doc._id,
      revision: doc._rev,
      sourceHash: source.sourceHash,
      errors: source.errors,
      changes,
    })
  }
  return result
}

// Разница рассчитывается заново по исходным ключам, без доверия к порядку массива.
export function plan(docs, pack) {
  const drafts = new Set(
    docs.filter((d) => d._id?.startsWith('drafts.')).map((d) => key(d).replace('/drafts.', '/')),
  )
  const index = new Map(docs.map((d) => [key(d), d]))
  const counts = {add: 0, same: 0, conflict: 0, missing: 0, changed: 0, skipped: 0}
  const actions = [],
    issues = []
  const ids = new Set()
  for (const row of pack) {
    const id = row.project + '/' + row.id
    if (ids.has(id)) throw Error('Повтор документа ' + id)
    ids.add(id)
    const doc = index.get(id)
    const issue = (kind, path = '') => {
      counts[kind]++
      issues.push({kind, id, path})
    }
    if (
      !doc ||
      blocked(row.id) ||
      drafts.has(id) ||
      !allowed(doc) ||
      doc._type !== row.type ||
      !doc._rev ||
      row.projectId !== projectIds[row.project] ||
      row.version !== 1 ||
      row.dataset !== 'production'
    ) {
      issue('skipped')
      continue
    }
    const current = inspect(doc)
    if (current.errors.length || row.sourceHash !== current.sourceHash) {
      issue('changed')
      continue
    }
    const rows = existing(doc)
    const seen = new Set()
    const proposed = []
    let incomplete = false
    for (const entry of row.changes) {
      const t = rows.get(entry.path)
      if (
        !t ||
        seen.has(entry.path) ||
        t.original !== entry.source ||
        fingerprint(t.original) !== entry.sourceHash
      ) {
        issue('changed', entry.path)
        incomplete = true
        continue
      }
      seen.add(entry.path)
      if (!entry.after?.trim() || (t.path === 'shortTagline' && entry.after.trim().length > 80)) {
        issue('missing', entry.path)
        incomplete = true
        continue
      }
      if (t.value.trim() === entry.after.trim()) {
        counts.same++
        continue
      }
      if (t.value.trim() || t.value !== entry.before) {
        issue('conflict', entry.path)
        incomplete = true
        continue
      }
      if (doc._rev !== row.revision) {
        issue('changed', entry.path)
        incomplete = true
        continue
      }
      proposed.push({...entry, field: t.field})
    }
    for (const path of rows.keys())
      if (!seen.has(path)) {
        issue('missing', path)
        incomplete = true
      }
    if (incomplete || !proposed.length) continue
    if (current.device || ['approved', 'review'].includes(record(doc.ru).status)) {
      issue('skipped')
      continue
    }
    counts.add += proposed.length
    actions.push({id, revision: row.revision, changes: proposed})
  }
  return {counts, issues, actions}
}

// Репетиция только в памяти. Снимок и журнал содержат лишь поля переводов.
export function simulate(docs, actions) {
  const local = structuredClone(docs)
  const journal = []
  const index = new Map(local.map((d) => [key(d), d]))
  for (const action of actions) {
    const doc = index.get(action.id)
    if (!doc || action.revision !== doc._rev || !Object.hasOwn(pc, doc._type))
      throw Error('Конфликт ревизии или типа')
    const before = structuredClone(doc.ru)
    const ru = (doc.ru ??= {_type: 'object'})
    const rows = existing(doc)
    for (const entry of action.changes) {
      const t = rows.get(entry.path)
      if (!t || t.field !== entry.field || t.value !== entry.before || t.original !== entry.source)
        throw Error('Изменился исходник')
      if (t.field === t.path) ru[t.field] = entry.after
      else {
        const list = (ru[t.field] ??= [])
        const row = list.find((r) => r.sourcePath === entry.path)
        if (row) row.value = entry.after
        else
          list.push({
            _type: 'object',
            _key: fingerprint(t.path),
            sourcePath: t.path,
            value: entry.after,
          })
      }
    }
    ru.status = 'draft'
    if (inspect(doc).missing.length) throw Error('Не заполнены поля ' + action.id)
    journal.push({
      id: action.id,
      revision: doc._rev,
      absent: before === undefined,
      before,
      after: structuredClone(ru),
    })
  }
  return {local, journal}
}
export function reverse(local, journal) {
  const byId = new Map(journal.map((row) => [row.id, row]))
  const conflicts = []
  const restored = local.map((doc) => {
    const row = byId.get(key(doc))
    if (!row) return doc
    if (doc._rev !== row.revision || !isDeepStrictEqual(doc.ru, row.after)) {
      conflicts.push(row.id)
      return doc
    }
    const {ru, ...original} = doc
    return row.absent ? original : {...original, ru: row.before}
  })
  return {restored, conflicts}
}
export function preview(pack, extras = {}) {
  const common = Object.create(null),
    byId = Object.create(null)
  for (const row of pack)
    for (const e of row.changes) {
      const k = e.source.trim(),
        v = e.after.trim()
      if (!v) throw Error('Нет перевода ' + row.id + ' ' + e.path)
      if (k === v && !/[а-яіїєґ]/i.test(k)) continue
      if (row.project === 'devices') (byId[row.id] ??= Object.create(null))[k] = v
      if (!Object.hasOwn(common, k)) common[k] = v
    }
  return {version: 1, common: {...common, ...extras}, byId}
}
function main() {
  const [dir, out] = process.argv.slice(2).filter((s) => !s.startsWith('--'))
  if (!dir) throw Error('Укажите локальную папку двух проекций и словаря')
  const read = (name) => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'))
  const docs = ['pc', 'devices'].flatMap((n) => {
    const docs = read(n).result
    if (
      !Array.isArray(docs) ||
      !docs.length ||
      docs.some((d) => !d._id || !d._rev || !Object.hasOwn(n === 'pc' ? pc : devices, d._type))
    )
      throw Error('Неверная проекция ' + n)
    return docs
  })
  const memory = read('memory')
  const pack = prepare(docs, memory)
  const proposed = plan(docs, pack)
  const sample = simulate(docs, proposed.actions.slice(0, 3))
  const batch = simulate(docs, proposed.actions)
  const repeat = plan(batch.local, pack)
  const rollback = [sample, batch].every((b) =>
    isDeepStrictEqual(reverse(b.local, b.journal).restored, docs),
  )
  const summary = {
    documents: pack.length,
    fields: pack.reduce((n, r) => n + r.changes.length, 0),
    ...proposed.counts,
    documentsToAdd: proposed.actions.length,
    sample: sample.journal.length,
    repeat: repeat.counts.add,
    rollback,
  }
  console.log(summary)
  if (!rollback || summary.repeat || summary.missing || summary.changed)
    throw Error('Проверка пакета не пройдена')
  if (!process.argv.includes('--export-local')) return
  if (!out) throw Error('Укажите новую папку для локального пакета')
  if (existsSync(out)) throw Error('Папка уже существует, выберите новую')
  const view = preview(pack, memory.extras)
  mkdirSync(out, {recursive: true})
  const save = (name, data) =>
    writeFileSync(join(out, name + '.json'), JSON.stringify(data), {flag: 'wx', mode: 0o600})
  save('summary', summary)
  save('issues', proposed.issues)
  save('translations', pack)
  save(
    'backup',
    batch.journal.map(({id, before, absent, revision}) => ({id, before, absent, revision})),
  )
  save('journal', batch.journal)
  save('ru-preview', view)
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()
