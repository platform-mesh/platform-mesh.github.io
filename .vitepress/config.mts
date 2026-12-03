import { withMermaid } from 'vitepress-plugin-mermaid'
import { copyFile, writeFile } from 'node:fs/promises'
import { fileURLToPath, URL } from 'node:url'
import markdownItFootnote from 'markdown-it-footnote'
import { loadNavigation, watchNavigation } from '../hack/docs-navigation.mjs'
import { generateVersions, renderVersions } from '../hack/generate-versions.mjs'
import { redirectURL } from '../hack/redirects.mjs'
import { loadLegacyRedirects, writeLegacyRedirects, legacyRedirectsPlugin } from '../hack/legacy-redirects.mjs'
import { movedPageRedirects } from '../hack/site-redirects.mjs'
import { stableDocumentationLink } from '../hack/version-paths.mjs'

// Versions are source directories, not build bases. Only PR previews need a
// deployment prefix; production and local development serve the site at /.
const base = process.env.PAGES_BASE
  ? '/' + process.env.PAGES_BASE.split('/').filter(Boolean).join('/') + '/'
  : '/'
const contentDirectory = fileURLToPath(new URL('../content', import.meta.url))
const configFile = fileURLToPath(import.meta.url)
const legacyRedirectsFile = fileURLToPath(new URL('redirects.yaml', import.meta.url))
const navigation = loadNavigation(contentDirectory)
const compatibilityRedirects = movedPageRedirects(navigation)

export default withMermaid({
  title: 'Platform Mesh',
  description: 'Platform Mesh - Building upon the Kubernetes API & Resource Model',
  srcDir: 'content',
  base,
  head: [
    ['link', { rel: 'icon', href: `${base}favicon.ico` }],
    // Existing release sites also consume this backwards-compatible shared list.
    // Previews use only their own built-in version list.
    ...(base === '/' ? [['script', { src: '/versions.js' }]] : []),
  ],

  transformPageData(pageData) {
    for (const action of pageData.frontmatter.hero?.actions || []) {
      if (action.link?.startsWith('latest-stable:')) {
        action.link = stableDocumentationLink(navigation.versions, action.link.slice('latest-stable:'.length))
      }
    }
    const redirect = pageData.frontmatter.redirect
    if (redirect) {
      pageData.frontmatter.search = false
      pageData.frontmatter.head = [
        ...(pageData.frontmatter.head || []),
        ['meta', { 'http-equiv': 'refresh', content: `0; url=${redirectURL(pageData.relativePath, redirect, base, navigation.versions)}` }],
      ]
    }
  },

  async buildEnd(config) {
    // Standalone builds/previews work without consulting gh-pages. Production
    // deployment augments this list with the legacy releases already published.
    await writeLegacyRedirects([...loadLegacyRedirects(legacyRedirectsFile), ...compatibilityRedirects], config.outDir, base)
    // Never let GitHub Pages render leftover Markdown as a second Jekyll site.
    await writeFile(`${config.outDir}/.nojekyll`, '')
    await writeFile(`${config.outDir}/versions.js`, renderVersions(await generateVersions(config.outDir)))
    for (const file of ['install.sh', 'llms.txt']) {
      await copyFile(fileURLToPath(new URL(`../${file}`, import.meta.url)), `${config.outDir}/${file}`)
    }
  },

  vite: {
    plugins: [
      watchNavigation(contentDirectory, configFile, navigation),
      legacyRedirectsPlugin(legacyRedirectsFile, base, compatibilityRedirects),
      {
        name: 'platform-mesh:development-versions',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url !== `${base}versions.js`) return next()
            res.setHeader('Content-Type', 'application/javascript')
            res.end(renderVersions(navigation.versions.map(({ name, label, path }) => ({ name, label, path }))))
          })
        },
      },
    ],
    resolve: {
      alias: [
        {
          find: /^.*\/VPFooter\.vue$/,
          replacement: fileURLToPath(new URL('theme/components/VPFooter.vue', import.meta.url)),
        },
        {
          find: /^.*\/VPFeature\.vue$/,
          replacement: fileURLToPath(new URL('theme/components/VPFeature.vue', import.meta.url)),
        },
      ],
    },
    optimizeDeps: { include: ['mermaid'] },
  },

  themeConfig: {
    nav: [
      { component: 'DocumentationNavLink' },
      { text: 'Community', link: '/community/' },
    ],
    logo: { src: '/pm_logo.svg', width: 24, height: 24 },
    outline: [2, 3, 4, 5],
    search: {
      provider: 'local',
      options: {
        _render(source, env, md) {
          const html = md.render(source, env)
          return env.frontmatter?.search === false || env.frontmatter?.redirect ? '' : html
        },
      },
    },
    sidebar: navigation.sidebar,
    docsVersions: navigation.versions,
    socialLinks: [{ icon: 'github', link: 'https://github.com/platform-mesh' }],
  },

  markdown: {
    config(md) { md.use(markdownItFootnote) },
  },
})
