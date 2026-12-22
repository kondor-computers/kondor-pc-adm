import React, {useState} from 'react'
import {inspect, review, states, str, type Data, type Approval} from './fields'

export type Translation = ReturnType<typeof inspect>['translations'][number]
export type Handlers = {
  edit: (entry: Translation, value: string) => void
  changeStatus: (control: Approval) => void
}

const names: Record<string, string> = {
  shortTagline: 'Подпись на карточке ПК',
  upgradePathNotes: 'Возможности апгрейда',
  title: 'Заголовок',
  description: 'Описание',
  cpuOptions: 'Процессор',
  gpuOptions: 'Видеокарта',
  ramOptions: 'Оперативная память',
  ssdOptions: 'Накопитель',
  warrantyOptions: 'Гарантия',
  components: 'Комплектующие',
  customFaq: 'Вопросы и ответы',
  heroTitle: 'Заголовок статьи',
  heroDescription: 'Анонс статьи',
  content: 'Текст статьи',
  items: 'Задачи',
  seo: 'SEO',
  sections: 'Блоки страницы',
  ukrName: 'Локальное название игры',
  coverImage: 'Обложка',
  photo: 'Фото',
  heroDesktopImage: 'Обложка для ПК',
  heroMobileImage: 'Мобильная обложка',
  heroImage: 'Основное фото',
  gallery: 'Галерея',
  assemblyVideoPoster: 'Обложка сборки',
  gameplayVideoPoster: 'Обложка геймплея',
}
export function Editor({
  doc,
  readOnly,
  edit,
  changeStatus,
}: {doc: Data; readOnly?: boolean} & Handlers) {
  const {translations, errors, status, missing, detached} = inspect(doc)
  const [gaps, setGaps] = useState(false)
  const [editing, setEditing] = useState("")
  const locked = Boolean(readOnly)
  return (
    <section style={{lineHeight: 1.55, fontSize: 14}}>
      <strong>RU · {states[status]}</strong>
      <p>
        Заполнено {translations.filter((t) => t.value.trim()).length} из {translations.length}.
        Изменения цен и остатков не требуют повторного перевода. Одобрение не публикует документ.
      </p>
      {detached.length > 0 && (
        <p>
          Прежние переводы без оригинала сохранены и не выводятся на витрине. Проверьте изменения
          перед одобрением. {detached.join(', ')}
        </p>
      )}
      {errors.map((e, i) => (
        <p key={i} role="alert">
          {e}
        </p>
      ))}
      <label>
        <input type="checkbox" checked={gaps} onChange={(e) => setGaps(e.target.checked)} /> Только
        пропуски и ошибки
      </label>
      {translations
        .filter((t) => !gaps || editing === t.path || missing.includes(t.path))
        .map((t) => (
          <div
            key={t.path}
            style={{padding: '14px 0', borderBottom: '1px solid #8886', overflowWrap: 'anywhere'}}
          >
            <strong>{names[t.field] ?? t.field}</strong> · <small>{t.path}</small>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,230px),1fr))',
                gap: 12,
              }}
            >
              <div lang="uk" style={{whiteSpace: 'pre-wrap'}}>
                UA · {t.original}
              </div>
              <label>
                RU {missing.includes(t.path) ? '· проверьте поле' : ''}
                <textarea
                  aria-label={'RU ' + t.path}
                  lang="ru"
                  readOnly={locked}
                  style={{
                    display: 'block',
                    width: '100%',
                    boxSizing: 'border-box',
                    font: 'inherit',
                    resize: 'vertical',
                    padding: 6,
                  }}
                  rows={Math.min(10, Math.max(2, Math.ceil(t.original.length / 38)))}
                  value={t.value}
                  onFocus={() => setEditing(t.path)}
                  onBlur={() => setEditing("")}
                  onChange={(e) => edit(t, e.target.value)}
                />
                {t.path === 'shortTagline' && (
                  <small>{t.value.length}/80 · главная, каталог, подбор и страница ПК</small>
                )}
              </label>
            </div>
          </div>
        ))}
      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16}}>
        {(['draft', 'review', 'approved'] as const).map((s) => (
          <button
            key={s}
            type="button"
            disabled={locked || s === status || (s !== 'draft' && !!missing.length)}
            onClick={() => changeStatus(review(doc, s))}
          >
            {s === 'draft' ? 'В черновик' : s === 'review' ? 'На проверку' : 'Одобрить перевод'}
          </button>
        ))}
      </div>
      {missing.length > 0 && (
        <p>
          Для одобрения проверьте {missing.length} полей. Украинскую версию можно редактировать
          независимо.
        </p>
      )}
      {str(doc._id).startsWith('drafts.') && <p>Вы редактируете черновик источника.</p>}
    </section>
  )
}
