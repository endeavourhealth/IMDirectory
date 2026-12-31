<template>
  <Popover ref="popover" :breakpoints="{ '960px': '75vw' }" class="concept-overlay-summary" style="max-width: 55vw">
    <div v-if="summary" class="result-overlay" data-testid="concept-overlay-summary">
      <div class="overlay-main">
        <p>
          <strong>iri: </strong>
          <span data-testid="overlay-iri">{{ summary.iri }}</span>
        </p>
        <p v-if="summary.code">
          <strong>Code: </strong>
          <span data-testid="overlay-code">{{ summary.code }}</span>
        </p>
        <p>
          <strong>Description: </strong>
          <span>{{ summary.description || "N/A" }}</span>
        </p>
      </div>
      <div>
        <p>
          <strong>Scheme: </strong>
          <span>{{ summary.scheme?.name || summary.scheme?.iri || "N/A" }}</span>
        </p>
        <p v-if="summary.status">
          <strong>Status: </strong>
          <span>{{ summary.status.name ?? summary.status.iri }}</span>
        </p>
      </div>
    </div>
  </Popover>
</template>

<script lang="ts" setup>
import { type Ref, onBeforeUnmount, ref } from "vue";
import type { SearchResultSummary } from "@endeavour/vue-library/models";
import Popover from "primevue/popover";
import { EntityService } from "@/services";

/** Delay before the summary appears, so it does not flash up as the pointer passes over */
const SHOW_DELAY_MS = 500;

const popover = ref<InstanceType<typeof Popover>>();
const summary: Ref<SearchResultSummary | undefined> = ref();
let timer: number | undefined;
/** Incremented on every show/hide so a slow summary request cannot open the overlay after the pointer has left */
let requestId = 0;

onBeforeUnmount(() => hide());

/**
 * Shows the concept's summary next to the event's target after a short delay.
 * Pass the summary itself when the caller already holds it (no API call is made); pass an iri to fetch it.
 */
function show(event: MouseEvent, concept: SearchResultSummary | string | undefined): void {
  hide();
  const target = event.currentTarget as HTMLElement | null;
  if (!concept || !target) return;
  const id = ++requestId;
  timer = window.setTimeout(async () => {
    let result: SearchResultSummary;
    if (typeof concept === "string") {
      try {
        result = await EntityService.getEntitySummary(concept);
      } catch {
        return;
      }
      if (id !== requestId) return;
    } else result = concept;
    summary.value = result;
    // The event has finished dispatching by now, so its currentTarget is gone: hand the popover the element explicitly
    if (target.checkVisibility()) popover.value?.show({ currentTarget: target } as unknown as Event, target);
  }, SHOW_DELAY_MS);
}

function hide(): void {
  requestId++;
  clearTimeout(timer);
  timer = undefined;
  popover.value?.hide();
  summary.value = undefined;
}

defineExpose({ show, hide });
</script>

<style scoped>
.result-overlay {
  display: flex;
  flex-flow: row nowrap;
  justify-content: flex-start;
  gap: 1rem;
  width: 100%;
}

.overlay-main {
  max-width: 65%;
  overflow-wrap: anywhere;
}
</style>
