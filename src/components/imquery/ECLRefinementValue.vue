<template>
  <div class="value-container">
    <Select
      v-model="valueConstraintOperator"
      :options="ConstraintOperatorOptions"
      option-label="label"
      option-value="value"
      style="width: 4.5rem"
      @change="updateValueConstraint"
    >
      <template #value="slotProps">
        <div v-if="slotProps.value" class="flex items-center">
          <div>{{ valueConstraintOperator }}</div>
        </div>
      </template>
      <template #option="slotProps">
        <div class="flex items-center" style="min-height: 1rem">
          <div>{{ slotProps.option.label }}</div>
        </div>
      </template>
    </Select>
    <div class="value-text-container">
      <AutocompleteSearchBar
        v-model:selected="selectedValue"
        :disabled="loadingValue || !hasFocus"
        :imQuery="imQueryForValueSearch"
        :root-entities="valueTreeRoots"
        :setupRootEntities="updateValueTreeRoots"
        :setupSearch="updateQueryForValueSearch"
        @update:selected="updateValue"
      />
    </div>
    <Button v-if="node.invalid" v-tooltip="'Value is invalid for property'" icon="fa-solid fa-exclamation" severity="danger" />
    <Button
      v-else-if="where.iri && isEmptyValueNode(node)"
      v-tooltip="'No value selected: pick one from the search results, or it will be left out'"
      aria-label="No value selected"
      data-testid="unselected-value-warning"
      icon="fa-solid fa-triangle-exclamation"
      severity="warn"
      text
    />
    <Button
      :disabled="!canAddValue"
      data-testid="add-refinement-button"
      icon="fa-solid fa-plus"
      label="Add value"
      outlined
      severity="secondary"
      type="button"
      @click="addValue"
    />
    <Button v-tooltip="'Remove value'" aria-label="Remove value" icon="fa-solid fa-xmark" severity="secondary" text @click.stop="deleteValue" />
    <ProgressSpinner v-if="loadingValue" class="loading-icon" stroke-width="8" />
  </div>
</template>

<script lang="ts" setup>
import { isEqual } from "lodash-es";
import { Ref, computed, inject, onMounted, ref, watch } from "vue";
import { Entail, IM, QUERY, SNOMED, ToastSeverity } from "@endeavour/vue-library/enums";
import { type Node, type QueryRequest, type SearchResultSummary, type TTIriRef, type Where } from "@endeavour/vue-library/models";
import Button from "primevue/button";
import { useToast } from "primevue/usetoast";
import AutocompleteSearchBar from "@/components/shared/AutocompleteSearchBar.vue";
import { ConstraintOperatorOptions } from "@/constants";
import { getConstraintOperator, isEmptyValueNode, setConstraintOperator } from "@/helpers/buildQuery";
import { EclService, QueryService } from "@/services";

interface Props {
  index: number;
}

const props = defineProps<Props>();
const where = defineModel<Where>("where", { default: () => ({}) });
const node = defineModel<Node>("node", { default: () => ({}) });
const emit = defineEmits(["deleteProperty"]);
const valueConstraintOperator: Ref<string | undefined> = ref<"<<">();
const loadingValue = ref(true);
const imQueryForValueSearch: Ref<QueryRequest | undefined> = ref();
const valueTreeRoots: Ref<string[] | undefined> = ref();
const selectedValue: Ref<SearchResultSummary> = ref({ iri: node.value.iri, name: node.value.name } as SearchResultSummary);
const forceValidation = inject("forceValidation") as Ref<boolean>;
const toast = useToast();
const allowableRanges: Ref<TTIriRef[]> = ref([]);
const hasFocus = computed(() => {
  return !!where.value.iri;
});
// Another value can only be added once the property and every existing value have been chosen
const canAddValue = computed(() => !!where.value.iri && !where.value.is?.some(value => isEmptyValueNode(value)));
watch(forceValidation, async () => {
  await updateIsValidPropertyValue();
});
watch(where, async (newValue, oldValue) => {
  if (!isEqual(newValue.iri, oldValue.iri)) {
    imQueryForValueSearch.value = undefined;
    allowableRanges.value = [];
  }
});

watch(node, async (newValue, oldValue) => {
  if (!isEqual(newValue.iri, oldValue.iri)) {
    imQueryForValueSearch.value = undefined;
    allowableRanges.value = [];
    selectedValue.value = { iri: newValue.iri, name: newValue.name } as SearchResultSummary;
  }
});

onMounted(async () => {
  loadingValue.value = true;
  await processValue();
  loadingValue.value = false;
});

function processValue() {
  if (node.value.iri) {
    selectedValue.value = { iri: node.value.iri, name: node.value.name } as SearchResultSummary;
    valueConstraintOperator.value = getConstraintOperator(node.value);
  } else {
    selectedValue.value = {} as SearchResultSummary;
    valueConstraintOperator.value = "<<";
  }
}

function updateValue(value: SearchResultSummary | undefined) {
  if (value?.iri) {
    node.value.iri = value.iri;
    node.value.name = value.name;
    node.value.invalid = false;
    selectedValue.value = value;
  } else if (selectedValue.value?.name) {
    // The user cleared the search text, so the value is no longer selected.
    // (The bar also reports nothing selected for a value that has no name to show: that value is kept.)
    delete node.value.iri;
    delete node.value.name;
    node.value.invalid = false;
    selectedValue.value = {} as SearchResultSummary;
  }
}

function deleteValue() {
  if (props.index === 0 && where.value!.is!.length === 1) {
    if (!node.value.iri) {
      emit("deleteProperty");
    } else {
      delete node.value.iri;
      delete node.value.name;
      node.value.entails = Entail.descendantsOrSelfOf;
      node.value.invalid = false;
      selectedValue.value = {} as SearchResultSummary;
      valueConstraintOperator.value = "<<";
    }
  } else where.value!.is!.splice(props.index, 1);
}

function updateValueConstraint(e: { value: string }) {
  setConstraintOperator(node.value, e.value);
}
function addValue() {
  where.value!.is!.push({} as Node);
}

async function updateQueryForValueSearch(): Promise<QueryRequest> {
  if (allowableRanges.value.length === 0) {
    await updateValueTreeRoots();
  }
  if (where.value.iri) {
    imQueryForValueSearch.value = {
      query: { iri: QUERY.IS_ALLOWABLE_RANGE },
      argument: [
        {
          parameter: "ranges",
          valueIriList: allowableRanges.value
        }
      ]
    } as QueryRequest;
    return imQueryForValueSearch.value;
  } else return {} as QueryRequest;
}
async function updateIsValidPropertyValue(): Promise<void> {
  if (selectedValue.value) {
    const imQuery = await updateQueryForValueSearch();
    imQuery.askIri = node.value.iri;
    const result = await QueryService.askQuery(imQuery);
    if (!result) {
      node.value.invalid = true;
      toast.add({
        severity: ToastSeverity.ERROR,
        summary: "Invalid property value",
        detail: `Value "${node.value.name}" is not valid for property for this concept";
        }"`,
        life: 3000
      });
    } else node.value.invalid = false;
  }
}

async function updateValueTreeRoots(): Promise<string[]> {
  let roots = [IM.ONTOLOGY_PARENT_FOLDER];
  if (where.value.iri && where.value.iri !== SNOMED.ANY) {
    const results = await EclService.getRangesForProperty(where.value.iri);
    if (results) {
      allowableRanges.value = results.map(c => ({ iri: c }));
      valueTreeRoots.value = results;
      return valueTreeRoots.value;
    }
  }
  allowableRanges.value = [{ iri: IM.ONTOLOGY_PARENT_FOLDER }];
  valueTreeRoots.value = roots;
  return valueTreeRoots.value;
}
</script>

<style scoped>
.value-container {
  display: flex;
  justify-content: flex-start;
  flex: 1 0 0;
  flex-flow: row nowrap;
  overflow: auto;
  align-items: center;
  gap: 0.25rem;
}

.value-text-container {
  flex: 1 1 0;
  width: 100%;
}
</style>
