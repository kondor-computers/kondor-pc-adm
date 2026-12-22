// Автономная проверка формы. Единственное место записи — отдельная копия витрины.
import {createServer} from 'node:http'
import {existsSync, readFileSync, writeFileSync, renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import {build} from 'esbuild'
import {inspect, review, slugOf, urlOf, fingerprint} from '../localization/fields.ts'

const origin = 'http://127.0.0.1:3345'
const root = new URL('../../.tools/editor48/kondor-pc-front/.local/', import.meta.url)
const file = new URL('editor-state.json', root)
const source = JSON.parse(readFileSync(new URL('cms-rehearsal.json', root)))
if (source.format !== 'local-rehearsal-v1') throw Error('Нет локальной копии')
const docs = source.pc.filter(d => inspect(d).translations.length)
const list = docs.map(d => ({id:d._id, label:d._type+' · '+(slugOf(d) || d.title || d._id)}))
const state = () => existsSync(file) ? JSON.parse(readFileSync(file)) :
  {revision:0, drafts:{}, applied:{}}

function save(input, db, doc) {
  const values = new Map(input.fields)
  const rows = inspect(doc).translations
  if (values.size !== rows.length) throw Error()
  const ru = structuredClone(doc.ru)
  for (const {path, field, key, original} of rows) {
    const value = values.get(path)
    if (typeof value !== 'string' || value.length > Math.max(20000, original.length * 3)) throw Error()
    // Шаблоны цен не являются редактируемыми суммами.
    const tokens = text => JSON.stringify(text.match(/\[\[[^\]]*\]\]/g)?.sort() ?? [])
    if (tokens(value) !== tokens(original) || value.replace(/\[\[[^\]]*\]\]/g,'').includes('[[')) throw Error()
    if (field === path) ru[field] = value
    else if (key) ru[field].find(row => row._key === key).value = value
    else (ru[field] ??= []).push({_key:fingerprint(path), _type:'object', sourcePath:path, value})
  }
  const status = input.status
  if (!['draft','review','approved'].includes(status)) throw Error()
  Object.assign(ru, review({...doc,ru}, status))
  const id = doc._id
  db.drafts[id] = {ru}
  if (input.apply === true) {
    if (status !== 'approved') throw Error()
    db.applied[id] = {ru}
  }
  db.revision++
  const temp = new URL('editor-'+randomUUID()+'.tmp',root)
  writeFileSync(temp, JSON.stringify(db), {flag:'wx',mode:0o600})
  renameSync(temp,file)
}

const result = await build({
  stdin: {
    contents: `import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {Workbench} from './localization/Workbench'
      createRoot(document.querySelector('main')).render(<Workbench/>)`,
    resolveDir:fileURLToPath(new URL('../',import.meta.url)), loader:'tsx',
  },
  define:{'process.env.NODE_ENV':'"production"'},bundle:true,write:false,minify:true,
})
const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kondor PC · Локальные переводы</title>
<style>body{font:15px/1.5 system-ui;color:#17212a;background:#edf2f6;margin:0}main{max-width:980px;margin:auto;padding:16px;background:white}
button,select,input{font:inherit;padding:6px 12px;max-width:100%;border:1px solid #99aabb;border-radius:6px;background:white}
button:enabled{cursor:pointer;color:#004e70}button:enabled:hover,button[aria-pressed=true]{background:#c9f3ff}
nav{display:flex;flex-wrap:wrap;gap:8px;align-items:center;position:sticky;top:0;background:#f3f9ff;padding:12px}
a{color:#006994}textarea{border-radius:4px}small{overflow-wrap:anywhere}h1{font-size:23px}</style>
</head><body><main></main><script src="/app.js"></script></body></html>`

createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  const fail = code => res.writeHead(code).end()
  if ('http://'+req.headers.host !== origin) return fail(403)
  try {
    if (req.method==='GET' && req.url==='/') return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
    if (req.method==='GET' && req.url==='/app.js') return res.writeHead(200,{'Content-Type':'text/javascript'}).end(result.outputFiles[0].contents)
    const url = new URL(req.url,origin)
    if (url.pathname !== '/document') return fail(404)
    const id = url.searchParams.get('id')
    const doc = docs.find(d=>id ? d._id===id : slugOf(d)==='stellar')
    if (!doc) return fail(404)
    let input
    if (req.method==='POST') {
      if (req.headers.origin!==origin || req.headers['content-type']!=='application/json') return fail(403)
      let body=''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body+=chunk
        if (body.length>1000000) return fail(413)
      }
      input=JSON.parse(body)
    } else if (req.method!=='GET') return fail(405)
    const db=state()
    if (req.method==='POST') {
      if (input.revision!==db.revision) return fail(409)
      save(input,db,doc)
    }
    const original = {...doc,ru:{...doc.ru,...source.simulation[doc._id]}}
    const current = {...original,...db.drafts[doc._id]}
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({
      doc:current, list, revision:db.revision, path:urlOf(doc), status:inspect(current).status,
    }))
  } catch {fail(400)}
}).listen(3345,'127.0.0.1',()=>console.log(origin))
