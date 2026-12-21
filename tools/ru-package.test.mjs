import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare, plan, simulate, reverse, preview} from './ru-package.mjs'
const source = {
  _type: 'build',
  _id: 'pc1',
  _rev: 'r1',
  slug: {current: 'one'},
  shortTagline: 'Доступний Full HD',
  priceUah: 42000,
  components: [{_key: 'main', humanDescription: 'Для офісу'}],
  reviews: [{text: 'Відгук'}],
}
const memory = {strings: {'Доступний Full HD': 'Доступный Full HD', 'Для офісу': 'Для офиса'}}
const docs = [source]
const pack = prepare(docs, memory)

test('Перевод по ID, без цен и отзывов, не зависит от slug', () => {
  assert.equal(pack[0].changes.length, 2)
  assert.ok(!JSON.stringify(pack).includes('Відгук'))
  assert.ok(!JSON.stringify(pack).includes('42000'))
  assert.equal(plan([{...source, slug: {current: 'new'}}], pack).counts.add, 2)
  assert.equal(preview(pack).common[source.shortTagline], 'Доступный Full HD')
})
test('Защита от перезаписи, черновиков, устаревших ревизий и неизвестных полей', () => {
  assert.equal(plan([{...source, ru: {shortTagline: 'Ручной перевод'}}], pack).counts.conflict, 1)
  assert.equal(plan([source, {...source, _id: 'drafts.pc1'}], pack).counts.skipped, 1)
  assert.equal(plan([{...source, _rev: 'r2', priceUah: 41000}], pack).counts.add, 0)
  assert.equal(plan([{...source, shortTagline: 'Зміна'}], pack).counts.changed, 1)
  const copy = structuredClone(pack)
  copy[0].changes[0].path = 'priceUah'
  assert.equal(plan(docs, copy).actions.length, 0)
  assert.equal(plan(docs, prepare(docs, {strings: {}})).counts.missing, 2)
})
test('Повтор не вносит изменений, откат не затрагивает последующие ручные правки', () => {
  const {local, journal} = simulate(docs, plan(docs, pack).actions)
  assert.equal(local[0].ru.components[0].sourcePath, 'components[main].humanDescription')
  assert.equal(plan(local, pack).counts.add, 0)
  assert.deepEqual(reverse(local, journal).restored, docs)
  local[0].ru.shortTagline = 'Редактор'
  assert.deepEqual(reverse(local, journal).conflicts, ['pc/pc1'])
  assert.equal(source.ru, undefined)
})
test('Существующий текст аксессуаров сохраняется даже при локальной корректировке', () => {
  const items = [{_type: 'item', _id: 'a', _rev: 'r', name: 'Миша', nameRu: 'Миша'}]
  const p = prepare(items, {strings: {}, overrides: {Миша: 'Мышь'}})
  assert.equal(plan(items, p).counts.conflict, 1)
  assert.equal(preview(p).byId.a.Миша, 'Мышь')
  assert.equal(items[0].nameRu, 'Миша')
})

test('Проверяет проект, версию схемы и повторы документов', () => {
  for (const field of [{projectId: 'unknown'}, {version: 2}, {dataset: 'other'}]) {
    assert.equal(plan(docs, [{...pack[0], ...field}]).counts.skipped, 1)
  }
  assert.throws(() => plan(docs, [...pack, ...pack]), /Повтор документа/)
})
