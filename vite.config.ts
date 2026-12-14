import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  server: {
    proxy: {
      '/api/': { target: 'http://127.0.0.1:9081', ws: true },
      '/feeds/': { target: 'http://127.0.0.1:9081' },
      '/uploads/': 'http://127.0.0.1:9081',
      '/rtc/': 'http://127.0.0.1:1985',
      '^/live/.+\\.(flv|m3u8|ts)(\\?|$)': {
        target: 'http://127.0.0.1:8080',
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      onwarn(warning, defaultHandler) {
        if (warning.code === 'SOURCEMAP_ERROR') {
          return
        }

        defaultHandler(warning)
      }
    }
  },
  plugins: [react()]
})
