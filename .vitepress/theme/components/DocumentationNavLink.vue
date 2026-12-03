<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import VPLink from 'vitepress/dist/client/theme-default/components/VPLink.vue'
import { versionNavigationLink } from '../../../hack/version-paths.mjs'

const { page, theme } = useData()
const link = computed(() => versionNavigationLink(page.value.relativePath, theme.value.docsVersions))
const active = computed(() => page.value.relativePath.startsWith('docs/'))
</script>

<template>
  <VPLink class="DocumentationNavLink" :class="{ active }" :href="link">
    <span>Documentation</span>
  </VPLink>
</template>

<style scoped>
.DocumentationNavLink {
  display: flex;
  align-items: center;
  padding: 0 12px;
  line-height: var(--vp-nav-height);
  font-size: 14px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}
.DocumentationNavLink.active,
.DocumentationNavLink:hover {
  color: var(--vp-c-brand-1);
}
:global(.VPNavScreenMenu) .DocumentationNavLink {
  padding: 12px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  line-height: 24px;
}
</style>
