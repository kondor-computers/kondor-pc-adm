import {getCliClient} from 'sanity/cli'
import {exportDataset} from '@sanity/export'
import {mkdir, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

async function snapshot() {
  const projectId = 'if6dzz62'
  const dataset = 'production'
  const client = getCliClient({projectId, dataset, apiVersion: '2025-02-19', useCdn: false})
  const published = await client
    .fetch('*[]', {}, {perspective: 'published'})
    .then((docs) => docs.filter((doc) => !doc._type.startsWith('system.')))
  const ids = new Map(published.map((doc) => [doc._id, doc._rev]))
  if (!ids.size || published.some((doc) => /^(drafts|versions)\./.test(doc._id)))
    throw Error('Invalid snapshot')
  const dir = resolve('../.tools', 'pc-snapshot-' + Date.now())
  await mkdir(dir)
  console.log(dir)
  await writeFile(resolve(dir, 'published.json'), JSON.stringify(published), {flag: 'wx'})
  const result = await exportDataset({
    client,
    dataset,
    outputPath: resolve(dir, 'snapshot.tar.gz'),
    drafts: false,
    types: [...new Set(published.map((doc) => doc._type))],
    filterDocument: (doc) => ids.get(doc._id) === doc._rev && ids.has(doc._id),
    assets: true,
    assetConcurrency: 8,
  })
  console.log('Export', result.documentCount, result.assetCount)
}
snapshot().catch((e) => {
  console.error(e.statusCode, e.message.slice(0, 120))
  process.exitCode = 1
})
