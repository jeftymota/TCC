import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // Importante para o Electron encontrar os arquivos HTML/CSS/JS localmente
  server: {
    port: 3000,
  }
})