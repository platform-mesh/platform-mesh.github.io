<template>
  <div v-if="versions.length > 1" class="version-selector">
    <select
      :value="currentVersion"
      :disabled="switching"
      @change="switchVersion"
      class="version-dropdown"
      aria-label="Select documentation version"
    >
      <option v-for="version in versions" :key="version.name" :value="version.name">
        {{ version.label }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useData, useRoute } from 'vitepress'
import { versionFromPath, versionSwitchTarget } from '../../../hack/version-paths.mjs'

interface Version {
  name: string
  label: string
  rootOnly?: boolean
  pages?: string[]
}

declare global {
  interface Window { PLATFORM_MESH_VERSIONS?: Version[] }
}

const { theme, site, page } = useData()
const route = useRoute()
const deployedVersions = ref<Version[]>([])
const switching = ref(false)
const builtVersions = computed<Version[]>(() => theme.value.docsVersions || [])
const currentVersion = computed(() => versionFromPath(
  page.value.relativePath === '404.md' ? route.path : page.value.relativePath,
  page.value.relativePath === '404.md' ? site.value.base : '/',
))
const versions = computed(() => {
  const combined = new Map<string, Version>()
  for (const version of [...deployedVersions.value, ...builtVersions.value]) combined.set(version.name, version)
  return [...combined.values()].sort((a, b) => {
    if (a.name === 'main') return -1
    if (b.name === 'main') return 1
    return b.name.replace(/^release-/, 'v').localeCompare(a.name.replace(/^release-/, 'v'), 'en', { numeric: true })
      || b.name.localeCompare(a.name)
  })
})

async function switchVersion(event: Event) {
  const name = (event.target as HTMLSelectElement).value
  const selected = versions.value.find(version => version.name === name)
  if (!selected || typeof window === 'undefined') return
  switching.value = true
  const base = site.value.base
  let target = versionSwitchTarget(window.location.pathname, base, selected, selected.pages)
  // Local version page lists give an immediate fallback. For legacy deployments,
  // verify the matching page before sending a reader to a potentially missing URL.
  if (!selected.pages && !selected.rootOnly) {
    try {
      if (!(await fetch(target, { method: 'HEAD' })).ok) target = `${base}${selected.name}/`
    } catch {
      target = `${base}${selected.name}/`
    }
  }
  window.location.assign(target)
}

onMounted(() => {
  // PR previews must stay inside their own build, not navigate into production.
  if (site.value.base === '/' && window.PLATFORM_MESH_VERSIONS?.length) {
    deployedVersions.value = window.PLATFORM_MESH_VERSIONS
  }
})
</script>

<style scoped>
.version-selector {
  display: inline-block;
  margin-left: 12px;
}
.version-dropdown {
  padding: 4px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 14px;
  cursor: pointer;
  transition: border-color 0.25s, background-color 0.25s;
}
.version-dropdown:hover {
  border-color: var(--vp-c-brand-1);
}
.version-dropdown:focus {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
.version-dropdown:disabled {
  cursor: wait;
}
</style>
