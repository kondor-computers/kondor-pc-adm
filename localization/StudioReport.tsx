import React, {useState} from 'react'
import {useClient} from 'sanity'
import {Demo} from './Demo'
import {Report} from './Report'
import type {Data} from './fields'
import {pcQuery} from './queries'

export function StudioReport() {
  const client = useClient({apiVersion: '2025-02-19'})
  const staging = client.config().dataset === 'staging'
  const [docs, save] = useState<Data[]>([])
  const [state, setState] = useState('idle')
  if (client.config().projectId === 'localonly')
    return (
      <div style={{height: '100%', overflow: 'auto'}}>
        <Demo />
      </div>
    )
  async function load() {
    setState('loading')
    try {
      const data = await client.fetch<Data[]>(
        pcQuery,
        {},
        {perspective: staging ? 'drafts' : 'published'},
      )
      save(data)
      setState('ready')
    } catch {
      setState('error')
    }
  }
  return (
    <div style={{padding: 20, height: '100%', overflow: 'auto'}}>
      <h2>{staging ? 'Документы ПК с черновиками · STAGING' : 'Опубликованные документы ПК'}</h2>
      <p>
        Проверяются тексты и связи в текущем проекте Studio. Аксессуары учитываются в общем
        локальном отчёте двух источников.
      </p>
      <button type="button" disabled={state === 'loading'} onClick={load}>
        Проверить переводы
      </button>
      {state === 'error' && <p role="alert">Не удалось прочитать данные. Повторите проверку.</p>}
      {state === 'ready' && <Report docs={docs} />}
    </div>
  )
}
