import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: '4ste5ykk',
    dataset: 'production'
  },
  studioHost: 'prowlerracing',
  deployment: {
    appId: 'nbhbh6nveg0cd6v5nx0tcf1d',
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  },
})
