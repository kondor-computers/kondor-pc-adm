import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {evaluate, parse} from 'groq-js'

const mod = await build({
  stdin: {
    contents: `export * from './localization/fields'
export * from './localization/queries'
export * from './localization/samples'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  write: false,
})
const {
  inspect,
  readiness,
  review,
  localized,
  pcQuery,
  devicesQuery,
  samples,
  sampleApprovals,
  update,
  pc,
} = await import(
  'data:text/javascript;base64,' + Buffer.from(mod.outputFiles[0].contents).toString('base64')
)
const [base, benefit, item] = samples
function translate(input) {
  let doc = structuredClone(input)
  for (const entry of inspect(doc).translations)
    doc = update(doc, entry, 'Перевод ' + entry.original)
  return {...doc, ru: {...doc.ru, ...review(doc, 'approved')}}
}
const buildDoc = translate(base)

test('Все пять состояний и независимость украинского оригинала', () => {
  assert.deepEqual(
    readiness(samples, sampleApprovals).map((row) => row.status),
    ['missing', 'approved', 'approved', 'review', 'stale', 'draft'],
  )
  assert.equal(base.ru, undefined)
  assert.throws(() => review(base, 'approved'))
  assert.equal(inspect({...base, ru: {shortTagline: '   '}}).missing.includes('shortTagline'), true)
  assert.throws(() =>
    review({...buildDoc, ru: {...buildDoc.ru, shortTagline: 'Я'.repeat(81)}}, 'approved'),
  )
  assert.equal(inspect({...buildDoc, ru: {...buildDoc.ru, shortTagline: 'Правка'}}).status, 'stale')
  assert.equal(inspect({...buildDoc, shortTagline: 'Новий текст'}).status, 'stale')
  assert.equal(inspect({...buildDoc, priceUah: 1, status: 'out_of_stock'}).status, 'approved')
})
test('Связанные документы, архив, сроки и непустой каталог обязательны', () => {
  const ready = (doc, others = []) => readiness([doc, ...others])[0].ready
  assert.ok(!ready(buildDoc))
  assert.ok(ready(buildDoc, [benefit]))
  for (const patch of [
    {status: 'archived'},
    {_id: 'drafts.demo'},
    {expiresAt: '2020-01-01'},
    {publishedAt: '2099-01-01'},
    {slug: null},
  ]) {
    assert.ok(!ready({...buildDoc, ...patch}, [benefit]))
  }
  const catalog = translate({
    _id: 'catalog',
    _type: 'seoPcCatalogPage',
    seo: {metaTitle: 'Комп’ютери'},
  })
  assert.ok(!ready(catalog))
  assert.ok(ready(catalog, [buildDoc, benefit]))
})
test('Подписи карточек, фото и опции связаны по ключу, цены остаются общими', () => {
  const doc = translate({
    ...base,
    ssdOptions: [
      {_key: 'one', label: 'Перший', priceDelta: 1},
      {_key: 'two', label: 'Другий'},
    ],
  })
  doc.ssdOptions.reverse()
  const result = localized([doc, benefit], base._id)
  assert.equal(result.shortTagline, 'Перевод Доступний Full HD')
  assert.equal(result.ssdOptions[0].label, 'Перевод Другий')
  assert.equal(result.ssdOptions[1].priceDelta, 1)
  assert.equal(result.gallery[0].alt, 'Перевод Вигляд спереду')
  assert.ok(inspect({...doc, ssdOptions: [{}, {}]}).errors.length)
  assert.ok(inspect({...doc, ssdOptions: [doc.ssdOptions[0], doc.ssdOptions[0]]}).errors.length)
  assert.ok(
    inspect({...doc, ru: {...doc.ru, gallery: [...doc.ru.gallery, ...doc.ru.gallery]}}).errors
      .length,
  )
  assert.equal(inspect({...doc, gallery: []}).status, 'stale')
  assert.ok(inspect({...doc, gallery: []}).detached.length)
})
test('Блоки страницы, таблица, FAQ и Portable Text сохраняют разметку и ссылки', () => {
  const block = {
    _key: 'b',
    _type: 'block',
    children: [{_key: 'txt', _type: 'span', text: 'Збірка', marks: ['link']}],
    markDefs: [{_key: 'link', _type: 'link', href: '/pk'}],
  }
  const doc = translate({
    _type: 'page',
    _id: 'p',
    slug: {current: 'test'},
    pathPrefix: 'promo',
    sections: [
      {_key: 'a', _type: 'faqAccordion', items: [{_key: 'q', question: 'Чому?', answer: [block]}]},
      {_key: 'b', _type: 'tableSection', table: {rows: [{_key: 'r', cells: ['Переваги']}]}},
      {_key: 'c', _type: 'heroSimple', h1: 'Привіт', cta: {text: 'Дивитись', href: '/pk'}},
    ],
    seo: {content: [block, {_type: 'image', _key: 'i', alt: 'Збірка', asset: {_ref: 'shared'}}]},
  })
  const ru = localized([doc], doc._id)
  assert.equal(ru.sections[0].items[0].answer[0].children[0].text, 'Перевод Збірка')
  assert.equal(ru.sections[1].table.rows[0].cells[0], 'Перевод Переваги')
  assert.equal(ru.sections[2].cta.href, '/pk')
  assert.deepEqual(ru.seo.content[0].children[0].marks, ['link'])
  assert.deepEqual(ru.seo.content[0].markDefs, block.markDefs)
  assert.equal(ru.seo.content[1].asset._ref, 'shared')
  assert.equal(block.children[0].text, 'Збірка')
})
test('Аксессуары используют поля Ru и требуют отдельного одобрения', () => {
  assert.ok(!localized([item], item._id))
  const ru = localized([item], item._id, sampleApprovals)
  assert.equal(ru.name, item.nameRu)
  assert.equal(ru.coloropts[0].color, 'Чёрный')
  assert.equal(ru.coloropts[0].photos[0].alt, 'Вид сверху')
  assert.equal(inspect({...item, description: 'Опис'}, sampleApprovals[item._id]).status, 'stale')
  assert.ok(!pc.item)
})
test('Оба GROQ-запроса работают офлайн, без отзывов и реквизитов', async () => {
  const dataset = [
    {...buildDoc, reviews: [{text: 'review'}]},
    benefit,
    item,
    {...item, _id: 'drafts.item'},
    {_type: 'paymentRequisites', _id: 'private'},
  ]
  async function query(text) {
    return (await evaluate(parse(text), {dataset})).get()
  }
  const docs = await query(pcQuery),
    deviceDocs = await query(devicesQuery)
  assert.equal(docs.length, 2)
  assert.equal(deviceDocs.length, 1)
  assert.equal(docs[0].reviews, undefined)
  assert.equal(deviceDocs[0].nameRu, item.nameRu)
  assert.ok(readiness([...docs, ...deviceDocs], sampleApprovals).every((row) => row.ready))
})

test('Приоритет категории и проверка связей с аксессуарами', () => {
  const category = {
    _type: 'category',
    _id: 'keyboard',
    name: 'Клавіатури',
    nameRu: 'Клавиатуры',
    items: [{_ref: item._id}],
  }
  const doc = {...item, cat: {_ref: 'old'}}
  const dataset = [doc, category]
  assert.equal(readiness(dataset, sampleApprovals)[0].ready, false)
  assert.ok(
    readiness(dataset, {...sampleApprovals, keyboard: review(category, 'approved')})[0].ready,
  )
  assert.equal(readiness([doc], sampleApprovals)[0].ready, false)
})

// Исполняем реальные обработчики формы и фабрики патчей установленной Studio.
// Только контекст React заменён подачей тестового документа. Клиент Sanity не создаётся.
test('Studio создаёт адресные правки RU и не меняет исходные поля', async () => {
  const {registerHooks, createRequire} = await import('node:module')
  const hooks = registerHooks({
    load(url, context, next) {
      return url.endsWith('.css')
        ? {format:'module', source:'export default {}', shortCircuit:true}
        : next(url, context)
    },
  })
  const sdk = await import('sanity').finally(() => hooks.deregister())
  const bundled = await build({
    entryPoints: ['localization/schema.tsx'],
    bundle:true, external:['sanity','react'], format:'cjs', write:false,
  })
  const require = createRequire(import.meta.url)
  const module = {exports:{}}
  let source = base
  const dependencies = name => name === 'sanity' ? {...sdk, useFormValue:()=>source} : require(name)
  new Function('module','require',bundled.outputFiles[0].text)(module,dependencies)
  const schema = module.exports.bilingual({name:'build',type:'document',fields:[{name:'sku', type:'string'}]})
  assert.deepEqual(schema.groups.map(g=>g.name), ['ua','ru'])
  assert.deepEqual(schema.fields[0].group,['ua'])
  let patches
  const input = () => schema.fields.find(f=>f.name==='ru').components.input({
    onChange: changes => { patches=sdk.PatchEvent.from(changes).prefixAll('ru').patches },
  }).props
  const entry = field => inspect(source).translations.find(t=>t.field===field)
  input().edit(entry('shortTagline'),'Перевод')
  assert.deepEqual(patches.map(p=>p.path), [['ru'],['ru','shortTagline'],['ru','status']])
  assert.equal(patches.at(-1).value,'draft')
  input().edit(entry('components'),'Описание')
  const insert = patches.find(p=>p.type==='insert')
  assert.deepEqual(insert.path,['ru','components',-1])
  assert.equal(insert.items[0].sourcePath,entry('components').path)
  source={...base,ru:{components:insert.items}}
  input().edit(entry('components'),'Новая версия')
  assert.deepEqual(patches[1].path,['ru','components',{_key:insert.items[0]._key},'value'])
  assert.equal(patches[1].value,'Новая версия')
  source=buildDoc
  const control=review(source,'approved')
  input().changeStatus(control)
  for(const [key,value] of Object.entries(control)) {
    assert.ok(patches.some(p=>p.path[0]==='ru' && p.path[1]===key && p.value===value))
  }
  assert.equal(base.ru,undefined)
})
