<script setup lang="ts">
import { computed } from 'vue'

import { Icon } from '~/components/icon'

interface ProviderButtonItem {
  type: string
  name: string
  title?: string
  icon?: string
  color?: string
  available?: number
  web_visible?: number
}

const props = withDefaults(
  defineProps<{
    items: ProviderButtonItem[]
    authorizing?: string
    notConfiguredTip?: string
  }>(),
  {
    authorizing: '',
    notConfiguredTip: '',
  },
)

const emit = defineEmits<{
  (event: 'select', item: ProviderButtonItem): void
}>()

const visibleItems = computed(() =>
  props.items.filter((item) => item.web_visible === undefined || item.web_visible === 1),
)

function buttonTitle(item: ProviderButtonItem) {
  return item.available === 0 && props.notConfiguredTip
    ? props.notConfiguredTip
    : item.title || item.name
}
</script>

<template>
  <div v-if="visibleItems.length" class="provider-buttons">
    <el-button
      v-for="item in visibleItems"
      :key="item.type"
      class="provider-button"
      :style="{ '--provider-color': item.color || '#909399' }"
      circle
      :loading="authorizing === item.type"
      :disabled="item.available === 0"
      :aria-label="item.title || item.name"
      :title="buttonTitle(item)"
      @click="emit('select', item)"
    >
      <Icon
        v-if="authorizing !== item.type"
        :icon="item.icon || 'ri:links-fill'"
        :width="20"
        :height="20"
        color="#fff"
      />
    </el-button>
  </div>
</template>

<style scoped>
.provider-buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
}

.provider-button {
  width: 38px !important;
  height: 38px !important;
  padding: 0 !important;
  border: 0 !important;
  color: #fff !important;
  background: var(--provider-color, var(--el-color-primary)) !important;
  box-shadow: 0 2px 8px rgb(0 0 0 / 12%);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    filter 0.18s ease;

  :deep(.el-icon) {
    font-size: 20px;
  }

  &:hover:not(.is-disabled) {
    transform: translateY(-2px);
    box-shadow: 0 6px 14px rgb(0 0 0 / 18%);
    filter: brightness(1.08);
  }

  &.is-disabled {
    opacity: 0.45;
    filter: grayscale(1);
    cursor: not-allowed;
    box-shadow: none;
  }
}
</style>
