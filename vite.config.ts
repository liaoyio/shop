import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { localHttps } from '@shopify/hydrogen/vite'
import markets from './plugins/markets.ts'

export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  plugins: [
    markets(),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tanstackStart({
      importProtection: {
        client: { files: ['**/*.server.*', 'src/server/**'] },
      },
      router: { routeFileIgnorePattern: '^(components|lib|ui)$' },
    }),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    localHttps({ enabled: process.env.npm_lifecycle_event === 'dev:https' })
  ],
})
