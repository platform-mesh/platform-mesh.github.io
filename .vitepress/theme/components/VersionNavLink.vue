<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import VPLink from 'vitepress/dist/client/theme-default/components/VPLink.vue'
import { versionNavigationLink } from '../../../hack/version-paths.mjs'

const props = defineProps<{ text: string; area?: string }>()
const { page } = useData()
const link = computed(() => versionNavigationLink(page.value.relativePath, props.area))
const active = computed(() => props.area
  ? page.value.relativePath.startsWith(link.value.slice(1))
  : /^(main|v\d+\.\d+)\/index\.md$/.test(page.value.relativePath))
</script>

<template>
  <VPLink class="VersionNavLink" :class="{ active }" :href="link">
    <span>{{ text }}</span>
  </VPLink>
</template>

<style scoped>
.VersionNavLink {
  display: flex;
  align-items: center;
  padding: 0 12px;
  line-height: var(--vp-nav-height);
  font-size: 14px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}
.VersionNavLink.active,
.VersionNavLink:hover {
  color: var(--vp-c-brand-1);
}
:global(.VPNavScreenMenu) .VersionNavLink {
  padding: 12px 0;
  border-bottom: 1px solid var(--vp-c-divider);
  line-height: 24px;
}
</style>
