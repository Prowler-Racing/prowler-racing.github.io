import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// User/org pages repo (prowler-racing.github.io) is served from the domain root.
export default defineConfig({ plugins: [react()], base: '/' })
