// Локальный стенд редактора. Без SDK Sanity, файлового сервера, записи на диск и внешней сети.
import {createServer} from 'node:http'
import {build} from 'esbuild'
const result = await build({
  stdin: {
    contents: `import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {Demo} from './localization/Demo'
      createRoot(document.querySelector('#app')).render(<Demo />)`,
    resolveDir: process.cwd(),
    loader: 'tsx',
  },
  define: {'process.env.NODE_ENV': '"production"'},
  bundle: true,
  write: false,
  minify: true,
})
const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kondor PC · Проверка переводов</title>
<style>body{color:#17212a;background:#fafbfc}button,select,input{font:inherit;padding:6px 12px}
button:enabled{cursor:pointer}td,th{border-bottom:1px solid #ccd4da;padding:7px}textarea{border-radius:4px}</style>
</head><body><div id="app"></div><script src="/demo.js"></script></body></html>`
createServer((req, res) => {
  if (
    req.headers.host !== '127.0.0.1:3344' ||
    req.method !== 'GET' ||
    !['/', '/demo.js'].includes(req.url)
  ) {
    res.writeHead(404).end()
    return
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  )
  res.setHeader(
    'Content-Type',
    req.url === '/' ? 'text/html; charset=utf-8' : 'application/javascript',
  )
  res.setHeader('Cache-Control', 'no-store')
  res.end(req.url === '/' ? html : result.outputFiles[0].contents)
}).listen(3344, '127.0.0.1', () => console.log('http://127.0.0.1:3344/'))
