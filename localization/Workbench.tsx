import React, {useEffect, useState} from 'react'
import {Editor} from './Editor'
import {inspect, record, str, type Data} from './fields'
import {update} from './samples'

type Result = {doc: Data; revision: number; path: string; list: {id:string; label:string}[]}

export function Workbench() {
  const [data, setData] = useState<Result>()
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [message, show] = useState('')
  const [ua, setUa] = useState(false)
  async function request(id:string, apply?:boolean) {
    setBusy(true)
    show('')
    try {
      const current = data && inspect(data.doc)
      const save = data && current && apply !== undefined
      const response = await fetch('/document?id='+encodeURIComponent(id), save ? {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({revision:data.revision, apply, status:current.status === 'missing' ? 'draft' : current.status,
          fields:current.translations.map(t=>[t.path,t.value])}),
      }:undefined)
      if (response.status===409) throw Error('Копия изменилась в другой вкладке. Скопируйте свои правки и обновите страницу.')
      if (!response.ok) throw Error('Проверьте текст, статус и шаблоны цен в двойных скобках. Операция не выполнена.')
      setData(await response.json())
      setDirty(false)
      if (save) show(apply ? 'Применено локально. Обновите страницу витрины.' : 'Сохранено локально. Витрина не изменилась.')
    } catch (e) { show(String(e)) }
    finally { setBusy(false) }
  }
  useEffect(()=>{void request(location.hash.slice(1))},[])
  useEffect(()=>{
    if (!dirty) return
    const warn = (e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload', warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  if (!data) return <p>{message || 'Загрузка…'}</p>
  const {doc,path,list}=data
  const id=str(doc._id)
  const change=(next:Data)=>{setData({...data,doc:next});setDirty(true);show('Есть несохранённые изменения')}
  const {translations,status}=inspect(doc)
  return <>
    <h1>Kondor PC · Локальные переводы</h1>
    <p>Отдельная копия каталога. Сохраните правки для проверки или одобрите перевод и примените его на локальной витрине. Исходный текст UA доступен для сравнения.</p>
    <select aria-label="Документ" disabled={busy || dirty} value={id} onChange={e=>{
      const next=e.target.value
      history.replaceState(null,'','#'+next)
      void request(next)
    }}>{list.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select>
    <nav>
      <button aria-pressed={ua} onClick={()=>setUa(true)}>UA</button>
      <button aria-pressed={!ua} onClick={()=>setUa(false)}>RU</button>
      <button disabled={busy || !dirty} onClick={()=>request(id,false)}>Сохранить</button>
      <button disabled={busy || status!=='approved'} onClick={()=>request(id,true)}>Применить на витрине</button>
      {path && <a target="_blank" rel="noreferrer" href={'http://127.0.0.1:3045'+path}>Проверить RU ↗</a>}
      <span role="status">{message}</span>
    </nav>
    {ua ? translations.map(t=><p key={t.path} lang="uk"><small>{t.path}</small><br/>{t.original}</p>) :
      <Editor key={id} doc={doc} readOnly={busy}
        edit={(t,value)=>change(update(doc,t,value))}
        changeStatus={control=>change({...doc,ru:{...record(doc.ru),...control}})}/>}
  </>
}
