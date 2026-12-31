<template>
  <div
    v-if="html"
    class="flex-auto justify-start"
    @click="click($event)"
    @contextmenu="onNodeContext"
    @mouseleave="hideOverlay"
    @mouseover="showOverlay"
    v-html="label"
  ></div>
  <Button
    v-else
    :label="label || iri"
    class="flex-auto justify-start p-0"
    link
    @click="click($event)"
    @contextmenu="onNodeContext"
    @mouseleave="hideOverlay"
    @mouseover="showOverlay"
  />
  <ContextMenu ref="vLinkMenu" :model="items" />
  <EntityOverlaySummary ref="overlay" />
</template>

<script lang="ts" setup>
import { onUnmounted, ref } from "vue";
import type { SearchResultSummary } from "@endeavour/vue-library/models";
import EntityOverlaySummary from "@/components/shared/EntityOverlaySummary.vue";
import { useDirectService } from "@/composables/useDirectService";

interface Props {
  iri: string;
  label?: string;
  /** view: open the details, select: select in the directory, emit: emit clicked (ctrl/cmd-click still opens the details) */
  action?: "view" | "select" | "emit";
  html?: boolean;
  /** The concept's summary, if the caller already holds it: shown on hover instead of fetching it by iri */
  summary?: SearchResultSummary;
}

const props = withDefaults(defineProps<Props>(), {
  action: "view",
  html: false
});

const emit = defineEmits<{
  navigateTo: [payload: string];
  clicked: [payload: string];
}>();

onUnmounted(() => {
  hideOverlay();
});

const vLinkMenu = ref();
const items = ref([
  { label: "Select", icon: "fa-duotone fa-list-tree", command: () => emit("navigateTo", props.iri) },
  {
    label: "View",
    icon: "fa-duotone fa-up-right-from-square",
    command: () => directService.view(props.iri)
  }
]);
const overlay = ref<InstanceType<typeof EntityOverlaySummary>>();
const directService = useDirectService();

function showOverlay(event: MouseEvent) {
  overlay.value?.show(event, props.summary ?? props.iri);
}

function hideOverlay() {
  overlay.value?.hide();
}

function onNodeContext(event: MouseEvent) {
  vLinkMenu.value.show(event);
}

async function click(event: MouseEvent) {
  try {
    if (event.metaKey || event.ctrlKey || props.action === "view") {
      await directService.view(props.iri);
    } else if (props.action === "emit") {
      emit("clicked", props.iri);
    } else {
      await directService.select(props.iri);
    }
  } finally {
    hideOverlay();
  }
}
</script>

<style scoped></style>
