import React, {useState} from 'react'
import {Editor} from './Editor'
import {Report} from './Report'
import {record, type Data} from './fields'
import {samples, sampleApprovals, update} from './samples'
export function Demo() {
  const [doc, save] = useState<Data>(samples[0])
  const [tab, setTab] = useState('ru')
  return (
    <main style={{maxWidth: 960, margin: '0 auto', padding: 20, fontFamily: 'system-ui'}}>
      <h1>Перевод карточки ПК · DEMO</h1>
      <p>Только тестовые данные. Изменения хранятся до перезагрузки страницы.</p>
      <button type="button" onClick={() => setTab('ua')}>
        UA
      </button>{' '}
      <button type="button" onClick={() => setTab('ru')}>
        RU
      </button>
      {tab === 'ua' ? (
        <p>
          <label>
            Подпись на карточке ПК{' '}
            <input
              value={String(doc.shortTagline)}
              onChange={(e) => save({...doc, shortTagline: e.target.value})}
            />
          </label>
        </p>
      ) : (
        <Editor
          doc={doc}
          edit={(e, v) => save(update(doc, e, v))}
          changeStatus={(control) => save({...doc, ru: {...record(doc.ru), ...control}})}
        />
      )}
      <Report docs={[doc, ...samples.slice(1)]} approvals={sampleApprovals} />
    </main>
  )
}
