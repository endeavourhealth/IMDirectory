<template>
  <Dialog :closable="false" :close-on-escape="false" :modal="true" :visible="showTypeSelector">
    <div class="type-selector">
      <div v-if="loading" class="loading-container">
        <ProgressSpinner />
      </div>
      <div v-else class="header-content-container">
        <span class="text">Select entity type</span>
        <div class="type-buttons-container">
          <button v-for="(option, idx) in typeOptions" v-bind:key="idx" class="custom-button" @click="typeSelected(option)">
            <span>{{ option.name }}</span>
          </button>
        </div>
      </div>
    </div>
  </Dialog>
</template>

<script lang="ts" setup>
import { Ref, inject, onMounted, ref } from "vue";

import { RDF } from "@endeavour/vue-library/enums";
import type { ExtendedEntityReferenceNode, TTEntity } from "@endeavour/vue-library/models";

import editorShapes from "@/constants/editorShapes";
import injectionKeys from "@/injectionKeys/injectionKeys";
import { EntityService } from "@/services";

interface Props {
  showTypeSelector?: boolean;
  updateShowTypeSelector: (value: boolean) => void;
}
const props = withDefaults(defineProps<Props>(), {
  showTypeSelector: false
});

const entityUpdate = inject(injectionKeys.editorEntity)?.updateEntity;

let loading = ref(false);
let typeOptions: Ref<ExtendedEntityReferenceNode[]> = ref([]);

onMounted(async () => {
  await setOptions();
});

async function setOptions() {
  loading.value = true;
  const entityTypes = await EntityService.getEntityChildren("http://endhealth.info/im#EntityTypes");
  typeOptions.value = entityTypes.filter(entityType => editorShapes.some(shape => shape.targetShape?.iri === entityType.iri));
  loading.value = false;
}

function typeSelected(data: ExtendedEntityReferenceNode) {
  const result: TTEntity = {};
  result[RDF.TYPE] = [{ iri: data.iri, name: data.name }];
  if (entityUpdate) entityUpdate(result);
  props.updateShowTypeSelector(false);
}
</script>

<style scoped>
.type-selector {
  width: 100%;
  height: 100%;
}

.header-content-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-flow: column nowrap;
  justify-content: center;
  align-items: center;
}

.loading-container {
  display: flex;
  flex-flow: row;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
}
.type-buttons-container {
  width: 80%;
  flex: 0 1 auto;
  display: flex;
  flex-flow: row wrap;
  justify-content: center;
  align-items: center;
  gap: 1rem;
}

.text {
  font-weight: 600;
  padding: 0 0 0.75rem 0;
}

.custom-button {
  cursor: pointer;
  padding: 0.5rem 1rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-border-radius-md);
  background: var(--p-content-background);
  color: var(--p-text-color);
  font-weight: 500;
}

.custom-button:hover,
.custom-button:focus-visible {
  border-color: var(--p-primary-color);
  background: var(--p-content-hover-background);
}
</style>
