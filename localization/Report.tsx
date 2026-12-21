import React, {useState} from 'react'
import {readiness, states, type Approvals, type Data, type Status} from './fields'
export function Report({docs, approvals}: {docs: Data[]; approvals?: Approvals}) {
  const [filter, setFilter] = useState('')
  const rows = readiness(docs, approvals)
  return (
    <section style={{fontSize: 14, lineHeight: 1.55}}>
      <h2>Готовность переводов RU</h2>
      <p>
        Готово {rows.filter((r) => r.ready).length} из {rows.length} ·{' '}
        <label>
          Фильтр{' '}
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Все</option>
            {Object.keys(states).map((s) => (
              <option key={s} value={s}>
                {states[s as Status]}
              </option>
            ))}
            <option value="blocked">Не готовы к показу</option>
          </select>
        </label>
      </p>
      <div style={{overflow: 'auto'}}>
        <table style={{textAlign: 'left', width: '100%'}}>
          <thead>
            <tr>
              {['Тип и ID', 'URL', 'Перевод', 'Проверка'].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter(
                (row) => !filter || (filter === 'blocked' ? !row.ready : row.status === filter),
              )
              .map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.type}
                    <br />
                    {row.id}
                  </td>
                  <td>{row.url || '—'}</td>
                  <td>{states[row.status]}</td>
                  <td style={{overflowWrap: 'anywhere'}}>
                    {row.ready ? 'Готово' : row.missing.join(', ') || 'Ждёт одобрения'}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
