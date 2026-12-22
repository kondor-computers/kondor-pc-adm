// Только витринные тексты. Не обходим произвольные поля документов, отзывы и реквизиты.
type Shape = {[name: string]: true | Shape | readonly [Shape] | 'cells' | 'blocks' | 'sections'}
const alt = {alt: true} as const
const faq: Shape = {question: true, answer: 'blocks'}
const seo: Shape = {
  metaTitle: true,
  metaDescription: true,
  keywords: 'cells',
  opengraphTitle: true,
  opengraphDescription: true,
  opengraphImage: alt,
  content: 'blocks',
}
const option: Shape = {description: true}
const namedOption: Shape = {label: true, description: true}
const table: Shape = {rows: [{cells: 'cells'}]}
const blocks: Record<string, Shape> = {
  block: {children: [{text: true}]},
  image: alt,
  table,
  gallerySection: {items: [{image: alt}]},
  faqAnswerButton: {label: true},
}
const sections: Record<string, Shape> = {
  breadcrumbs: {},
  anchorNav: {items: [{label: true}]},
  heroSimple: {h1: true, subtitle: true, cta: {text: true}, bgImage: alt},
  textBlock: {heading: true, subheading: true, body: 'blocks'},
  imageFull: {image: alt, caption: true},
  imageTextSplit: {heading: true, body: 'blocks', image: alt, cta: {text: true}},
  featureList: {heading: true, subheading: true, features: [{title: true, text: true}]},
  mediaVideo: {posterImage: alt, caption: true},
  statsStrip: {stats: [{value: true, label: true}]},
  faqAccordion: {heading: true, items: [faq]},
  ctaPromoBanner: {title: true, promoText: true, button: {text: true}},
  tableSection: {heading: true, table},
}
export const routes: Record<string, string> = {
  seoHomePage: '/',
  seoPickerPage: '/pidbir',
  seoPickerResultPage: '/pidbir/rezultat',
  seoCustomBuildPage: '/sborka',
  seoPcCatalogPage: '/pk',
  seoAccessoriesPage: '/catalog',
  seoDeliveryPaymentPage: '/dostavka-oplata',
  seoWarrantyPage: '/garantiya',
  seoContactsPage: '/kontakty',
  seoPublicOfferPage: '/legal/publichna-oferta',
  seoPrivacyPolicyPage: '/legal/politika-konfidentsiynosti',
  seoRequisitesPage: '/legal/pravova-informatsiya',
  blogPage: '/blog',
  homePcTasksSection: '/',
}
export const pc: Record<string, Shape> = {
  build: {
    shortTagline: true,
    upgradePathNotes: true,
    cpuOptions: [option],
    gpuOptions: [option],
    ramOptions: [option],
    ssdOptions: [namedOption],
    warrantyOptions: [namedOption],
    components: [{displayName: true, humanDescription: true}],
    heroImage: alt,
    gallery: [alt],
    assemblyVideoPoster: alt,
    gameplayVideoPoster: alt,
    customFaq: [faq],
    seo,
  },
  buildBenefit: {title: true, description: true},
  buildAddon: {title: true, description: true},
  game: {ukrName: true, description: true, coverImage: alt},
  page: {sections: 'sections', seo},
  homePcTasksSection: {items: [{name: true}]},
  blogPost: {
    heroTitle: true,
    heroDescription: true,
    heroDesktopImage: alt,
    heroMobileImage: alt,
    content: 'blocks',
    customFaq: [faq],
    seo,
  },
  blogAuthor: {photo: alt},
  blogPage: {seo},
}
for (const type of Object.keys(routes)) if (type.startsWith('seo')) pc[type] = {seo}

// Существующая Studio аксессуаров хранит переводы на том же уровне с суффиксом Ru.
export const devices: Record<string, Shape> = {
  item: {
    name: true,
    generalname: true,
    description: true,
    preordertext: true,
    seoTitle: true,
    seoDescription: true,
    seoImage: alt,
    coloropts: [{color: true, photos: [alt]}],
    chars: [{name: true, char: true}],
    complect: [{name: true, icon: alt}],
  },
  category: {name: true, image: alt, seo},
  badge: {text: true},
}
export type Data = Record<string, unknown>
export type Segment = string | number
export type Entry = {field: string; path: string; at: Segment[]; original: string; inline?: string}
export function record(x: unknown): Data {
  return x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Data) : {}
}
export function str(x: unknown) {
  return typeof x === 'string' ? x : ''
}
export function collect(doc: Data) {
  const type = str(doc._type)
  const entries: Entry[] = [],
    errors: string[] = []
  const device = Object.hasOwn(devices, type)
  function visit(o: Data, shape: Shape, parent: string, at: Segment[]) {
    for (const [name, kind] of Object.entries(shape)) {
      const v = o[name],
        path = parent ? parent + '.' + name : name
      if (v == null || (name === 'preordertext' && (!o.preorder || o.outOfStock))) continue
      const next = [...at, name]
      const field = String(next[0])
      if (kind === true) {
        if (typeof v !== 'string') errors.push(path)
        else if (v.trim())
          entries.push({
            field,
            path,
            at: next,
            original: v,
            inline: device ? str(o[name + 'Ru']) : undefined,
          })
      } else if (
        kind === 'blocks' ||
        kind === 'sections' ||
        kind === 'cells' ||
        Array.isArray(kind)
      ) {
        if (!Array.isArray(v)) {
          errors.push(path)
          continue
        }
        const seen = new Set<string>()
        for (const [i, x] of v.entries()) {
          // Массивы строк Sanity не имеют _key. При правке ячейки одобрение сбрасывается.
          if (kind === 'cells') {
            if (typeof x !== 'string') errors.push(path)
            else if (x.trim())
              entries.push({
                field,
                path: path + '[' + i + ']',
                at: [...next, i],
                original: x,
                inline: device
                  ? str((Array.isArray(o[name + 'Ru']) ? (o[name + 'Ru'] as unknown[]) : [])[i])
                  : undefined,
              })
            continue
          }
          const row = record(x),
            key = str(row._key) || str(row.id)
          if (!key || seen.has(key)) {
            errors.push(path + ' — отсутствует или повторяется ключ ' + key)
            continue
          }
          seen.add(key)
          const child =
            kind === 'blocks'
              ? blocks[str(row._type)]
              : kind === 'sections'
                ? sections[str(row._type)]
                : kind[0]
          const sub = path + '[' + encodeURIComponent(key) + ']'
          if (!child || typeof child !== 'object') errors.push(sub + ' — неизвестный тип')
          else visit(row, child, sub, [...next, i])
        }
      } else if (typeof v !== 'object' || Array.isArray(v)) errors.push(path)
      else visit(record(v), kind as Shape, path, next)
    }
  }
  if (device || Object.hasOwn(pc, type)) visit(doc, (device ? devices : pc)[type], '', [])
  else errors.push('Неизвестный тип ' + type)
  return {entries, errors, device}
}

export const states = {
  missing: 'Нет перевода',
  draft: 'Черновик',
  review: 'На проверке',
  approved: 'Одобрен',
  stale: 'Устарел',
}
export type Status = keyof typeof states
export type Approval = {status?: string; sourceHash?: string; translationHash?: string}
export function array(x: unknown): Data[] {
  return Array.isArray(x) ? x.map(record) : []
}
// Два независимых счётчика для обнаружения правок. Это не подпись и не механизм авторизации.
export function fingerprint(value: unknown) {
  const s = JSON.stringify(value)
  let a = 2166136261,
    b = 5381
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 16777619)
    b = Math.imul(b, 33) ^ s.charCodeAt(i)
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0')
}
export function slugOf(doc: Data) {
  return str(doc.slug) || str(record(doc.slug).current)
}
export function urlOf(doc: Data) {
  const type = str(doc._type),
    slug = slugOf(doc)
  const base: Record<string, string> = {
    build: 'pk',
    item: 'catalog',
    blogPost: 'blog',
    page: str(doc.pathPrefix),
  }
  if (base[type] && slug) return '/ru/' + base[type] + '/' + slug
  if (type === 'category') return '/ru/catalog'
  return routes[type] ? '/ru' + (routes[type] === '/' ? '' : routes[type]) : ''
}
export function inspect(doc: Data, deviceApproval?: Approval) {
  const {entries, errors, device} = collect(doc)
  const type = str(doc._type),
    ru = record(doc.ru)
  const control = device ? (deviceApproval ?? {}) : ru
  const byPath = new Map<string, Data>()
  const wanted = new Set(entries.map((e) => e.path))
  const detached: string[] = []
  for (const field of Object.keys(pc[type] ?? {})) {
    const keys = new Set<string>()
    for (const row of array(ru[field])) {
      const path = str(row.sourcePath),
        key = str(row._key)
      if (
        !key ||
        keys.has(key) ||
        byPath.has(path) ||
        (!path.startsWith(field + '[') && !path.startsWith(field + '.'))
      ) {
        errors.push('Неверная или устаревшая привязка ' + (path || field))
      }
      if (!wanted.has(path)) detached.push(path)
      keys.add(key)
      byPath.set(path, row)
    }
  }
  const translations = entries.map((e) => ({
    ...e,
    value: e.inline ?? (e.field === e.path ? str(ru[e.field]) : str(byPath.get(e.path)?.value)),
    key: str(byPath.get(e.path)?._key),
  }))
  const required: Record<string, string[]> = {
    build: ['shortTagline'],
    buildBenefit: ['title'],
    buildAddon: ['title'],
    item: ['name'],
    category: ['name'],
    badge: ['text'],
    blogPost: ['heroTitle', 'heroDescription', 'content'],
    page: ['sections'],
    homePcTasksSection: ['items'],
  }
  for (const name of required[type] ?? []) {
    if (!entries.some((e) => e.field === name)) errors.push('Нет исходного поля ' + name)
  }
  const gaps = translations
    .filter((t) => !t.value.trim() || (t.path === 'shortTagline' && t.value.length > 80))
    .map((t) => t.path)
  const missing = [...errors, ...gaps]
  const ordered = [...translations].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const sourceHash = fingerprint([1, type, ordered.map((t) => [t.path, t.original])])
  const translationHash = fingerprint(ordered.map((t) => [t.path, t.value]))
  const changed =
    (control.sourceHash && control.sourceHash !== sourceHash) ||
    (control.translationHash && control.translationHash !== translationHash)
  let status: Status = 'missing'
  if (control.status === 'approved' || control.status === 'review') {
    status =
      changed || !control.sourceHash || !control.translationHash || missing.length
        ? 'stale'
        : control.status
  } else if (control.status === 'draft' || translations.some((t) => t.value.trim()))
    status = 'draft'
  return {translations, errors, missing, status, sourceHash, translationHash, device, detached}
}
export function review(doc: Data, status: 'review' | 'approved' | 'draft') {
  const {sourceHash, translationHash, missing} = inspect(doc)
  if (status !== 'draft' && missing.length) throw Error('Проверьте поля: ' + missing.join(', '))
  return {status, sourceHash, translationHash}
}

function links(doc: Data, categories: Map<string, string>) {
  const refs: Data[] = []
  if (doc._type === 'build') {
    refs.push(
      ...array(doc.includedBenefits),
      ...array(doc.availableAddons).map((row) => record(row.addon)),
    )
  }
  if (doc._type === 'blogPost') refs.push(record(doc.author))
  if (doc._type === 'homePcTasksSection')
    for (const card of array(doc.items)) refs.push(...array(card.games))
  if (doc._type === 'item') {
    // Как в resolveCatalogItems: сначала категория со ссылкой на товар, затем старое поле cat.
    const category = categories.get(str(doc._id))
    if (category) refs.push({_ref: category})
    else if (doc.cat) refs.push(record(doc.cat))
    if (doc.badge) refs.push(record(doc.badge))
  }
  return refs.map((r) => str(r._ref))
}
export type Approvals = Record<string, Approval>
export function readiness(docs: Data[], approvals: Approvals = {}, now = Date.now()) {
  const ids = new Map<string, number>()
  for (const doc of docs) {
    const id = str(doc._id)
    ids.set(id, (ids.get(id) ?? 0) + 1)
  }
  const rows = docs.map((doc) => {
    const id = str(doc._id),
      type = str(doc._type),
      url = urlOf(doc)
    const result = inspect(doc, approvals[id])
    const missing = [...result.missing]
    if (ids.get(id) !== 1) missing.push('Повтор ID')
    if (!id || /^(drafts|versions)\./.test(id)) missing.push('Нет опубликованного источника')
    if (['build', 'page', 'blogPost', 'item'].includes(type) && !url)
      missing.push('Нет адреса страницы')
    if (type === 'page' && !['game-pc', 'promo'].includes(str(doc.pathPrefix)))
      missing.push('Неверный префикс')
    if (doc.status === 'archived' || doc.isActive === false || doc.enabled === false)
      missing.push('Отключено')
    if (doc.publishedAt && !(Date.parse(str(doc.publishedAt)) <= now))
      missing.push('Срок публикации не наступил')
    if (doc.expiresAt && !(Date.parse(str(doc.expiresAt)) > now))
      missing.push('Срок действия истёк')
    return {
      type,
      id,
      url,
      status: result.status,
      missing,
      // Имя игры и автор общие. При появлении текста или alt снова нужен перевод.
      ready: !missing.length && (result.status === 'approved' ||
        (['game', 'blogAuthor'].includes(type) && !result.translations.length &&
          !result.detached.length && result.status === 'missing' && !doc.ru)),
    }
  })
  const categories = new Map<string, string>()
  const ordered = docs
    .filter((d) => d._type === 'category')
    .sort((a, b) => Number(a.pos ?? 0) - Number(b.pos ?? 0))
  for (const category of ordered)
    for (const item of array(category.items)) {
      const id = str(item._ref)
      if (id && !categories.has(id)) categories.set(id, str(category._id))
    }
  const index = new Map(rows.map((row) => [row.id, row]))
  for (const [i, doc] of docs.entries()) {
    const row = rows[i]
    for (const id of links(doc, categories)) {
      if (!index.get(id)?.ready) row.missing.push('Связь: ' + (id || 'нет ID'))
    }
    row.ready = row.ready && !row.missing.length
  }
  for (const row of rows) {
    const type =
      row.type === 'seoPcCatalogPage' ? 'build' : row.type === 'seoAccessoriesPage' ? 'item' : ''
    if (type && !rows.some((r) => r.type === type && r.ready)) {
      row.missing.push('Нет готовых карточек')
      row.ready = false
    }
  }
  return rows
}

// Накладываем исключительно текст на копию текущего источника. Структура, marks, ссылки,
// порядок, цены и файлы всегда приходят из него. Пустая RU-страница не заменяется украинской.
export function localized(
  docs: Data[],
  id: string,
  approvals: Approvals = {},
  now = Date.now(),
): Data | null {
  const report = readiness(docs, approvals, now)
  const i = report.findIndex((r) => r.id === id && r.ready)
  if (i < 0) return null
  const copy = structuredClone(docs[i])
  for (const {at, value} of inspect(copy, approvals[id]).translations) {
    let target: unknown = copy
    for (const part of at.slice(0, -1)) target = (target as Data)[part]
    ;(target as Data)[at[at.length - 1]] = value
  }
  return copy
}
