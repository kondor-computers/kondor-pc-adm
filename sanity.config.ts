import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {table} from '@sanity/table'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'

declare const process: {env: {SANITY_STUDIO_LOCAL_ONLY?: string; SANITY_STUDIO_TARGET?: string}}
// Отдельный ручной запуск после проверки интеграций. CLI остаётся на localonly.
const staging =
  process.env.SANITY_STUDIO_LOCAL_ONLY === 'true' &&
  process.env.SANITY_STUDIO_TARGET !== 'production' &&
  typeof window !== 'undefined' &&
  window.location.origin === 'http://localhost:3333' &&
  /^\/staging(\/|$)/.test(window.location.pathname)
const localOnly =
  process.env.SANITY_STUDIO_TARGET !== 'production' ||
  (typeof window !== 'undefined' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname)) ||
  process.env.SANITY_STUDIO_LOCAL_ONLY === 'true'

export default defineConfig({
  name: 'default',
  basePath: staging ? '/staging' : '/',
  title: staging ? 'Kondor PC · STAGING · Черновики' : 'kondor-pc-admin',

  projectId: staging ? 'if6dzz62' : localOnly ? 'localonly' : 'if6dzz62',
  dataset: staging ? 'staging' : localOnly ? 'development' : 'production',

  plugins: [table(), structureTool({structure}), ...(staging ? [] : [visionTool()])],
  ...(staging
    ? {
        document: {actions: () => []},
        releases: {enabled: false},
        scheduledDrafts: {enabled: false},
      }
    : {}),

  schema: {
    types: schemaTypes,
  },
})
