<template>
  <div class="return-editor">
    <div>
      <span class="name">Dataset item name (optional)</span>
      <InputText v-model="match.name" class="match-name" type="text" @update:model-value="updateName" />
    </div>
    <div class="return-column-editor">
      <div class="as-editor font-bold">Column name</div>
      <div v-if="matchList.length > 0" class="as-editor font-bold">Source clause</div>
      <div class="property-display font-bold">Property / Logic</div>
    </div>
    <template v-if="match.return">
      <div v-for="rIndex in match.return.keys()" :key="rIndex" class="return-column-editor">
        <ReturnColumnEditor
          v-model:column="match.return[rIndex]"
          v-model:match="match"
          :baseType="baseType"
          :matchList="matchList"
          @updateMatch="updateMatch"
        />
        <div class="flex gap-2 ml-auto">
          <Button class="delete-button" icon="fa-solid fa-trash" severity="danger" size="small" text @click="removeReturn(rIndex)" />
        </div>
      </div>
    </template>
    <div>
      <Button class="add-button" severity="secondary" outlined icon="fa-solid fa-plus" label="Add column" size="small" @click="addColumn" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { Ref, onMounted, ref } from "vue";

import type { Node, Query, Return, Where } from "@endeavour/vue-library/models";

import Button from "primevue/button";
import InputText from "primevue/inputtext";

import ReturnColumnEditor from "@/components/imquery/ReturnColumnEditor.vue";
import { createMatchList } from "@/helpers/buildQuery";
import { PropertyMatch } from "@/interfaces/PropertyMatch";

interface Props {
  baseType: Node;
}
const props = defineProps<Props>();
const match = defineModel<Query>("match", { default: () => ({}) });
const emit = defineEmits<{
  navigateTo: [payload: string];
  addProperty: [where: Where];
  updateMatch: [match: Query];
}>();
const matchList: Ref<PropertyMatch[]> = ref([]);
onMounted(async () => {
  createMatchList(match.value, props.baseType, matchList.value);
});

function updateName() {
  emit("updateMatch", match.value);
}
function updateMatch(newMatch: Query) {
  emit("updateMatch", newMatch);
}
function addColumn() {
  if (!match.value.return) match.value.return = [];
  const returnIndex = match.value.return.length - 1;
  match.value.return.push({ as: "c" + returnIndex } as Return);
}

function removeReturn(index: number) {
  match.value.return!.splice(index, 1);
  emit("updateMatch", match.value);
}
</script>

<style scoped>
.name {
  padding-right: 1rem;
}
.match-name {
  width: 50rem;
}
.return-editor {
  max-height: 90%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}
.return-column-editor {
  display: flex;
  width: 100%;
  flex-direction: row;
}

.property-display {
  display: flex;
  flex-direction: row;
}
.as-editor {
  width: 15rem;
}</style>
