<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { stableDocumentationLink } from '../../../hack/version-paths.mjs'

const props = withDefaults(defineProps<{ path?: string }>(), { path: '' })
const { theme } = useData()
const link = computed(() => withBase(stableDocumentationLink(theme.value.docsVersions, props.path)))
</script>

<template>
  <a :href="link"><slot /></a>
</template>
