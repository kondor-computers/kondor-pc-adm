// Локальная сверка двух проекций. Читаем только явно указанные JSON, ничего не отправляем.
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
const bundle = await build({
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
const {pcQuery, devicesQuery, samples, sampleApprovals, readiness} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
)
const args = process.argv.slice(2)
function read(path) {
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))
}
if (args.length === 1 && args[0] === '--queries') {
  console.log(JSON.stringify({pcQuery, devicesQuery}, null, 2))
} else if (args.length === 0) {
  console.log('Демонстрационные данные')
  console.table(readiness(samples, sampleApprovals))
} else if (args.length === 2 || args.length === 3) {
  const [pc, devices, approvals] = args.map(read)
  if (!Array.isArray(pc) || !Array.isArray(devices))
    throw Error('Нужны два JSON-массива с проекциями документов')
  const rows = readiness([...pc, ...devices], approvals)
  console.log(JSON.stringify(rows, null, 2))
  if (rows.some((row) => !row.ready)) process.exitCode = 1
} else {
  throw Error('node tools/ru-report.mjs [--queries | pc.json devices.json [approvals.json]]')
}
