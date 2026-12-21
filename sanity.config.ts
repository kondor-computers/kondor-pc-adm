import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {table} from '@sanity/table'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'

declare const process: {env: {SANITY_STUDIO_LOCAL_ONLY?: string}}
const localOnly =
  (typeof window !== 'undefined' && ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname)) ||
  process.env.SANITY_STUDIO_LOCAL_ONLY === 'true'

export default defineConfig({
  name: 'default',
  title: 'kondor-pc-admin',

  projectId: localOnly ? 'localonly' : 'if6dzz62',
  dataset: localOnly ? 'development' : 'production',

  plugins: [table(), structureTool({structure}), visionTool()],

  schema: {
    types: schemaTypes,
  },
})
