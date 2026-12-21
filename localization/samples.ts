import {array, fingerprint, record, review, type Data} from './fields'
import type {Translation} from './Editor'

// Только вымышленные документы. Это отдельный набор для локального просмотра без Sanity.
export function update(doc: Data, entry: Translation, value: string): Data {
  const {field, path, key} = entry
  const ru = record(doc.ru)
  const rows = array(ru[field])
  const next =
    path === field
      ? value
      : key
        ? rows.map((r) => (r._key === key ? {...r, value} : r))
        : [...rows, {_key: fingerprint(path), _type: 'object', sourcePath: path, value}]
  return {...doc, ru: {...ru, status: 'draft', [field]: next}}
}
const build: Data = {
  _id: 'demo-pc',
  _type: 'build',
  name: 'DEMO',
  slug: {current: 'demo'},
  shortTagline: 'Доступний Full HD',
  priceUah: 41000,
  components: [{_key: 'cpu', humanDescription: 'Для сучасних ігор'}],
  includedBenefits: [{_ref: 'demo-benefit'}],
  gallery: [{_key: 'front', alt: 'Вигляд спереду'}],
}
const benefit: Data = {
  _id: 'demo-benefit',
  _type: 'buildBenefit',
  title: 'Тестування',
  ru: {title: 'Тестирование'},
}
const item: Data = {
  _id: 'demo-item',
  _type: 'item',
  name: 'Клавіатура Demo',
  nameRu: 'Клавиатура Demo',
  slug: 'demo-keyboard',
  coloropts: [
    {
      _key: 'black',
      color: 'Чорний',
      colorRu: 'Чёрный',
      photos: [{_key: 'hero', alt: 'Вигляд зверху', altRu: 'Вид сверху'}],
    },
  ],
}
const task: Data = {
  _id: 'demo-task',
  _type: 'buildAddon',
  title: 'Додаткова послуга',
  ru: {title: 'Дополнительная услуга'},
}
export const samples: Data[] = [
  build,
  {...benefit, ru: {...record(benefit.ru), ...review(benefit, 'approved')}},
  item,
  {...task, ru: {...record(task.ru), ...review(task, 'review')}},
  {
    ...task,
    _id: 'demo-old',
    title: 'Інша послуга',
    ru: {...record(task.ru), ...review(task, 'approved')},
  },
  {_type: 'game', _id: 'demo-game', description: 'Нова гра', ru: {description: 'Игра'}},
]
export const sampleApprovals = {'demo-item': review(item, 'approved')}
