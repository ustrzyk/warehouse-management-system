
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        strictPort: true,
        // Przekierowuję wywołania /api na lokalne API, żeby ominąć CORS w trybie dev.
        proxy: {
            '/api': {
                target: 'https://localhost:7163',
                changeOrigin: true,
                // Akceptuję lokalny certyfikat deweloperski HTTPS bez weryfikacji.
                secure: false,
            },
        },
    },
})
