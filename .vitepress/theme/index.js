import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import VersionNavLink from './components/VersionNavLink.vue'
import './custom.css'

export default {
  ...DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('VersionNavLink', VersionNavLink)
  },
}