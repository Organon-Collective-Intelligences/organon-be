import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }, dedupe: ['vue', 'zod'] },
  server: {
    host: '127.0.0.1', port: 5178, strictPort: true,
    fs: { allow: ['.', '../organon-platform', '../organon-mettle', '../judgement-soul'] },
    proxy: { '/api/account':{target:'http://127.0.0.1:4300',changeOrigin:false}, '/api': { target: 'http://127.0.0.1:5179', changeOrigin: false } },
  },
  preview: { host: '127.0.0.1', port: 4275, strictPort: true },
})
