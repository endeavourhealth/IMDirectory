<template>
  <div v-if="visible" class="shortcut">
    <Button v-if="url" link as="a" :href="url" :target="newTab ? '_blank' : ''" class="shortcut-container">
      <IMFontAwesomeIcon
        v-if="isArray(icon) || icon.startsWith('fa-')"
        class="shortcut-icon"
        :icon="icon"
        :size="getIconSize(size)"
        :style="'color:' + color"
      />
      <img v-else :src="icon" alt="link-image" class="shortcut-image" :style="'height:' + size + 'rem;width:' + (size + 1) + 'rem'" />
      <p v-tooltip.bottom="{ value: label }" class="label">{{ label }}</p>
    </Button>
    <Button v-if="command" link as="a" class="shortcut-container command-shortcut" @click="command()">
      <IMFontAwesomeIcon
        v-if="isArray(icon) || icon.startsWith('fa-')"
        class="shortcut-icon"
        :icon="icon"
        :size="getIconSize(size)"
        :style="'color:' + color"
      />
      <img v-else :src="icon" alt="link-image" class="shortcut-image" :style="'height:' + size + 'rem;' + 'width:' + (size + 1) + 'rem'" />
      <p v-tooltip.bottom="{ value: label }" class="label">{{ label }}</p>
    </Button>
  </div>
</template>

<script setup lang="ts">
import { isArray } from "lodash-es";

interface Props {
  icon: string | string[];
  label: string;
  url?: string;
  command?: () => void;
  color: string;
  size: number;
  newTab?: boolean;
  visible?: boolean;
}
withDefaults(defineProps<Props>(), {
  newTab: false,
  visible: true
});

function getIconSize(size: number): "1x" | "2x" | "3x" | "4x" | "5x" | "6x" | "7x" | "8x" | "9x" | "10x" {
  switch (size) {
    case 1:
      return "1x";
    case 2:
      return "2x";
    case 3:
      return "3x";
    case 4:
      return "4x";
    case 5:
      return "5x";
    case 6:
      return "6x";
    case 7:
      return "7x";
    case 8:
      return "8x";
    case 9:
      return "9x";
    case 10:
      return "10x";
    default:
      throw new Error("invalid icon size. Must be a number between 1-10");
  }
}
</script>

<style scoped>
.shortcut-container {
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  gap: 0.25rem;
  width: 8rem;
  height: 100%;
  padding: 0.75rem 0.5rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-border-radius-lg);
  color: var(--p-text-color);
  text-decoration: none;
}

.shortcut-container:hover {
  border-color: var(--p-primary-color);
  background: var(--p-content-hover-background);
}

.shortcut-icon {
  display: flex;
  flex-flow: row nowrap;
  align-items: center;
  justify-content: center;
}

.label {
  margin: 0;
  text-align: center;
  font-size: 0.875rem;
}
</style>
