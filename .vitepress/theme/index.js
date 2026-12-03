import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import DocumentationNavLink from './components/DocumentationNavLink.vue'
import StableDocLink from './components/StableDocLink.vue'
import './custom.css'

export default {
  ...DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('DocumentationNavLink', DocumentationNavLink)
    app.component('StableDocLink', StableDocLink)
  },
}