import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Puts the built stylesheet inside index.html: as a separate file it would hold up the loading screen on a slow network. */
const inlineCss = (): Plugin => ({
  name: 'inline-css',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) =>
      html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/g, (tag, file) => {
        const css = bundle?.[file]
        if (css?.type !== 'asset') return tag
        delete bundle![file]
        return `<style>${css.source}</style>`
      }),
  },
})

// User/org pages repo (prowler-racing.github.io) is served from the domain root.
export default defineConfig({ plugins: [react(), inlineCss()], base: '/' })
