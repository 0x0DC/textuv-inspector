import {defineConfig} from 'vitest/config'

export default defineConfig({
  base: './',
  build: { target:'es2022', modulePreload:{polyfill:false} },
  server: { host:'127.0.0.1' },
  preview: { host:'127.0.0.1' },
  test: {include:['tests/**/*.test.ts']},
  plugins: [{
    name:'textuv-private-page', apply:'build',
    transformIndexHtml() {
      return [{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:"default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; worker-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; manifest-src 'self'"}, injectTo:'head-prepend' as const}]
    }
  }]
})
