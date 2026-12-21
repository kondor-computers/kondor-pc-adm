import {defineCliConfig} from 'sanity/cli'

// Команды CLI не должны наследовать рабочий dataset при локальном запуске.
declare const process: {env: Record<string, string | undefined>}
const live = process.env.SANITY_STUDIO_TARGET === 'production' &&
  process.env.SANITY_STUDIO_LOCAL_ONLY !== 'true'

export default defineCliConfig({
  api: {
    projectId: live ? 'if6dzz62' : 'localonly',
    dataset: live ? 'production' : 'development'
  },
  deployment: {
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: live,
  }
})
