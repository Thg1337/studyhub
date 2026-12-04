import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { localApi } from './scripts/local-api.js'
import { getPageMetadata, notFoundPage, pageMetaElements, publicPages, SITE_URL } from './src/lib/pageMetadata.js'

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

function pageDocument(html, page) {
  const tags = pageMetaElements(page).map(([tag, attributes]) => {
    const values = Object.entries(attributes).map(([key, value]) => `${key}="${escapeHtml(value)}"`)
    return `<${tag} data-page-meta ${values.join(' ')}>`
  })
  return html.replace('<!-- page metadata -->', [
    `<title>${escapeHtml(page.title)}</title>`,
    ...tags
  ].join('\n    '))
}

function pageDocuments() {
  let root
  let outDir

  return {
    name: 'studyhub-page-documents',
    configResolved(config) {
      root = config.root
      outDir = resolve(root, config.build.outDir)
    },
    transformIndexHtml(html, context) {
      if (!context.server) return html
      const pathname = new URL(context.originalUrl || '/', SITE_URL).pathname
      return pageDocument(html, getPageMetadata(pathname))
    },
    async writeBundle() {
      const template = await readFile(resolve(outDir, 'index.html'), 'utf8')
      await mkdir(resolve(outDir, 'quiz'), { recursive: true })
      const pages = Object.values(publicPages)
      const sitemap = pages.filter((page) => !page.noindex)
        .map((page) => `  <url><loc>${escapeHtml(page.url)}</loc></url>`)
      const netlifyRoutes = Object.entries(publicPages)
        .filter(([, page]) => page.file.startsWith('quiz/'))
        .map(([path, page]) => `${encodeURI(path)}  /${page.file}  200`)

      await Promise.all([
        ...[...pages, notFoundPage].map((page) => writeFile(resolve(outDir, page.file), pageDocument(template, page))),
        copyFile(resolve(root, 'previa-animacoes-studyhub.jpg'), resolve(outDir, 'previa-animacoes-studyhub.jpg')),
        writeFile(resolve(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`),
        writeFile(resolve(outDir, 'sitemap.xml'), [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...sitemap,
          '</urlset>'
        ].join('\n')),
        writeFile(resolve(outDir, '_redirects'), [...netlifyRoutes, '/*  /404.html  404', ''].join('\n'))
      ])
    },
    configurePreviewServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url, SITE_URL).pathname
        const acceptsHtml = !request.headers.accept || request.headers.accept.includes('text/html') || request.headers.accept === '*/*'
        if (!['GET', 'HEAD'].includes(request.method) || !acceptsHtml || pathname.startsWith('/api/') || extname(pathname)) {
          return next()
        }
        const page = getPageMetadata(pathname)
        try {
          const html = await readFile(resolve(outDir, page.file))
          response.writeHead(page === notFoundPage ? 404 : 200, { 'Content-Type': 'text/html; charset=utf-8' })
          response.end(request.method === 'HEAD' ? undefined : html)
        } catch (error) {
          next(error)
        }
      })
    }
  }
}

export default defineConfig({
  plugins: [react(), pageDocuments(), localApi()],
  server: { port: 5173, open: true }
})
