import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the site works at prowler-racing.github.io and under a sub-path.
export default defineConfig({ base: './', plugins: [react()], build: { target: 'es2022' } });
