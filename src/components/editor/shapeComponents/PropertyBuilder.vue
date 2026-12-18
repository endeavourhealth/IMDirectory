<template>
  <div class="property-builder">
    <div class="title-bar">
      <h2 v-if="shape.showTitle" class="title">{{ shape.name }}</h2>
      <h2 v-if="showRequired && shape.showTitle" class="required">*</h2>
    </div>
    <div class="property-panel" :class="invalid && showValidation && 'property-panel-invalid'">
      <table data-testid="property-builder">
        <thead>
          <tr>
            <th class="col-path">Property</th>
            <th class="col-range">
              <div class="range-header">
                <span>Range</span>
                <span class="range-filter">
                  <span>Search in</span>
                  <Select
                    v-model="rangeType"
                    :options="propertyRangeTypes"
                    option-label="label"
                    option-value="value"
                    size="small"
                    aria-label="Range type to search"
                    @change="updateRangeType"
                  >
                    <template #option="slotProps">
                      <div v-tooltip="slotProps.option.tooltip">{{ slotProps.option.label }}</div>
                    </template>
                  </Select>
                </span>
              </div>
            </th>
            <th class="col-flag">Required</th>
            <th class="col-flag">Unique</th>
            <th class="col-actions"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in dmProperties" v-bind:key="index" class="property">
            <td>
              <AutocompleteSearchBar
                v-model:selected="row.path"
                :class="row.error === 'Property must have a path' && invalid && showValidation ? 'field-invalid' : ''"
                :imQuery="pSuggestions"
                :root-entities="['http://endhealth.info/im#Properties']"
                :search-placeholder="'Select property'"
                data-testid="property-autocomplete"
              />
              <div v-if="invalid && showValidation && row.error" class="error-message-text">{{ row.error }}</div>
            </td>
            <td>
              <AutocompleteSearchBar
                v-model:selected="row.range"
                :class="row.error === 'Property must have a range' && invalid && showValidation ? 'field-invalid' : ''"
                :imQuery="rSuggestions"
                :search-placeholder="'Select range'"
                data-testid="range-autocomplete"
              />
            </td>
            <td class="col-flag"><Checkbox v-model="row.required" binary aria-label="Required" /></td>
            <td class="col-flag"><Checkbox v-model="row.unique" binary aria-label="Unique" /></td>
            <td class="col-actions">
              <Button
                :disabled="index == 0 || dmProperties[index - 1].inherited != undefined"
                severity="secondary"
                text
                size="small"
                icon="fa-solid fa-chevron-up"
                aria-label="Move up"
                @click="moveUp(index)"
              />
              <Button
                :disabled="index == dmProperties.length - 1"
                severity="secondary"
                text
                size="small"
                icon="fa-solid fa-chevron-down"
                aria-label="Move down"
                @click="moveDown(index)"
              />
              <Button
                severity="danger"
                text
                size="small"
                icon="fa-solid fa-trash"
                aria-label="Delete property"
                data-testid="delete-property-button"
                @click="deleteProperty(index)"
              />
            </td>
          </tr>
          <tr>
            <td colspan="5">
              <div class="add-buttons">
                <Button
                  severity="secondary"
                  outlined
                  size="small"
                  icon="fa-solid fa-plus"
                  label="Add property"
                  data-testid="add-property-button"
                  @click="addProperty"
                />
                <Button
                  severity="secondary"
                  text
                  size="small"
                  icon="fa-solid fa-pencil"
                  label="Create new"
                  data-testid="create-new-property-button"
                  @click="directService.create()"
                />
              </div>
            </td>
          </tr>
          <tr v-for="(row, index) in dmPropertiesInherited" v-bind:key="'inherited-' + index" class="property inherited">
            <td class="read-only">
              <span data-testid="property-path-search">{{ row.path.name || row.path.iri }}</span>
              <div v-if="invalid && showValidation && row.error" class="error-message-text">{{ row.error }}</div>
            </td>
            <td class="read-only">
              <span data-testid="property-range-search">{{ row.range?.name || row.range?.iri }}</span>
            </td>
            <td class="col-flag"><Checkbox :model-value="row.required" binary disabled aria-label="Required" /></td>
            <td class="col-flag"><Checkbox :model-value="row.unique" binary disabled aria-label="Unique" /></td>
            <td class="col-actions">
              <Tag
                v-if="row.inherited && row.inherited.length > 0"
                v-tooltip.top="getInheritedTooltipName(row.inherited)"
                severity="secondary"
                class="cursor-pointer"
                @click="directService.view(row.inherited[0].iri)"
              >
                <span>Inherited <IMFontAwesomeIcon icon="fa-duotone fa-arrow-up-right-from-square" /></span>
              </Tag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <span v-if="invalid && showValidation" class="error-message-text">{{ validationErrorMessage }}</span>
  </div>
</template>

<script lang="ts" setup>
import { ComputedRef, Ref, computed, inject, onMounted, ref, watch } from "vue";

import { IMFontAwesomeIcon } from "@endeavour/vue-library/components";
import { IM, NAMESPACE, RDF, RDFS, SHACL, SNOMED, XSD } from "@endeavour/vue-library/enums";
import { isArrayHasLength, isArrayOf } from "@endeavour/vue-library/helpers";
import {
  type PropertyShape,
  type QueryRequest,
  QueryRequestSchema,
  type SearchResultSummary,
  type TTEntity,
  type TTIriRef,
  isTTIriRef
} from "@endeavour/vue-library/models";

import { cloneDeep } from "lodash-es";

import AutocompleteSearchBar from "@/components/shared/AutocompleteSearchBar.vue";
import { useDirectService } from "@/composables/useDirectService";
import { EditorMode } from "@/enums";
import { propertyRangeTypes } from "@/helpers/EditorMethods";
import { updateRangeQuery } from "@/helpers/EditorMethods";
import injectionKeys from "@/injectionKeys/injectionKeys";
import { Property } from "@/models";
import { EntityService } from "@/services";

interface Props {
  shape: PropertyShape;
  mode: EditorMode;
  value?: Property[];
  position?: number;
}

interface SimpleProp {
  path: SearchResultSummary;
  range: SearchResultSummary | undefined;
  rangeType: string;
  required: boolean;
  unique: boolean;
  inherited: TTIriRef[] | undefined;
  error: string | undefined;
}

const props = defineProps<Props>();
const directService = useDirectService();
const rangeType: Ref<string> = ref("concept");
const showValidation = ref(false);

const entityUpdate = inject(injectionKeys.editorEntity)?.updateEntity;
const editorEntity = inject(injectionKeys.editorEntity)!.editorEntity;
const updateValidity = inject(injectionKeys.editorValidity)?.updateValidity;
const updateValidationCheckStatus = inject(injectionKeys.forceValidation)?.updateValidationCheckStatus;
const valueVariableMap = inject(injectionKeys.valueVariableMap)!.valueVariableMap;
const forceValidation = inject(injectionKeys.forceValidation)?.forceValidation;
if (forceValidation) {
  watch(forceValidation, async () => {
    if (updateValidity) {
      await updateValidity(props.shape, editorEntity, valueVariableMap, key, invalid, validationErrorMessage);
      if (updateValidationCheckStatus) updateValidationCheckStatus(key);
      showValidation.value = true;
    }
  });
}

const showRequired: ComputedRef<boolean> = computed(() => {
  return !!(props.shape.minCount && props.shape.minCount > 0);
});

const dmProperties: Ref<SimpleProp[]> = ref([]);
const dmPropertiesInherited: Ref<SimpleProp[]> = ref([]);
const loading = ref(true);
const pSuggestions = ref({
  query: {
    and: [
      {
        typeOf: {
          iri: RDF.PROPERTY
        },
        where: {
          iri: IM.HAS_STATUS,
          is: [{ iri: IM.ACTIVE }, { iri: IM.DRAFT }]
        }
      }
    ]
  }
} as QueryRequest);
const rSuggestions = ref({
  query: {
    where: {
      and: [
        {
          iri: RDF.TYPE,
          is: [{ iri: IM.CONCEPT_SET }, { iri: IM.VALUE_SET }, { iri: IM.CONCEPT }]
        },
        {
          iri: IM.HAS_SCHEME,
          is: [{ iri: NAMESPACE.SNOMED }, { iri: NAMESPACE.IM }, { iri: NAMESPACE.XSD }]
        },
        {
          iri: IM.HAS_STATUS,
          is: [{ iri: IM.ACTIVE }, { iri: IM.DRAFT }]
        }
      ]
    }
  }
} as QueryRequest);
const validationErrorMessage: Ref<string | undefined> = ref();
const invalid = ref(false);

const key = props.shape.path.iri;

watch(
  () => cloneDeep(props.value),
  (newValue, oldValue) => {
    if (JSON.stringify(newValue) !== JSON.stringify(oldValue)) processProps();
  }
);

watch(
  () => cloneDeep(dmProperties.value),
  async (newValue, oldValue) => {
    if (JSON.stringify(newValue) !== JSON.stringify(oldValue) && JSON.stringify(loading.value) === "false") {
      for (const v in newValue) {
        if (
          oldValue.length <= newValue.length &&
          oldValue[v] &&
          newValue[v].range !== undefined &&
          JSON.stringify(newValue[v].range?.iri) !== JSON.stringify(oldValue[v].range?.iri)
        ) {
          if (newValue[v].range?.iri) {
            const newRangeType = await getRangeType(newValue[v].range!.iri!.toString());
            dmProperties.value[v].rangeType = newRangeType!.toString();
          }
        }
      }
      await update();
    }
  }
);

onMounted(() => {
  loading.value = true;
  processProps();
  loading.value = false;
});

function updateRangeType(e: { value: string }) {
  rangeType.value = e.value;
  updateRangeQuery(rSuggestions.value, rangeType.value);
}

function processProps() {
  const newData: SimpleProp[] = [];
  const newInheritedData: SimpleProp[] = [];
  if (props.value && isArrayHasLength(props.value)) {
    for (const p of props.value) {
      processProperty(newData, newInheritedData, p);
    }
  }
  dmProperties.value = newData;
  dmPropertiesInherited.value = newInheritedData;
}

function getInheritedTooltipName(inherited: TTIriRef[]) {
  return inherited.length ? inherited[0].name : "";
}

function processProperty(newData: SimpleProp[], newInheritedData: SimpleProp[], property: Property) {
  let rangeType;
  if (property[SHACL.DATATYPE]) {
    rangeType = SHACL.DATATYPE;
  } else if (property[SHACL.CLASS]) {
    rangeType = SHACL.CLASS;
  } else if (property[SHACL.NODE]) {
    rangeType = SHACL.NODE;
  } else {
    rangeType = "UNKNOWN";
  }

  let pathIri = undefined;
  let pathName = undefined;
  let rangeIri = undefined;
  let rangeName = undefined;
  if (property[SHACL.PATH]?.[0]) {
    pathIri = property[SHACL.PATH]?.[0].iri;
  }
  if (property[SHACL.PATH]?.[0]) {
    pathName = property[SHACL.PATH]?.[0].name;
  }
  const rangeTypeValue = property[rangeType];
  if (isArrayOf(rangeTypeValue, isTTIriRef) && rangeTypeValue.length > 0) {
    rangeIri = rangeTypeValue[0].iri;
    rangeName = rangeTypeValue[0].name;
  }
  const row: SimpleProp = {
    path: {
      iri: pathIri!,
      name: pathName,
      scheme: { iri: "", name: "" },
      status: { iri: "", name: "" },
      type: []
    },
    range: {
      iri: rangeIri!,
      name: rangeName,
      scheme: { iri: "", name: "" },
      status: { iri: "", name: "" },
      type: []
    },
    rangeType: rangeType,
    required: property[SHACL.MINCOUNT] != 0,
    unique: property[SHACL.MAXCOUNT] != 0,
    inherited: property[IM.INHERITED_FROM],
    error: undefined
  };

  row.error = propertyError(row);

  if (property[IM.INHERITED_FROM]) {
    newInheritedData.push(row);
  } else newData.push(row);
}

function propertyError(row: SimpleProp) {
  if (!row?.path?.iri) {
    return "Property must have a path";
  } else if (!row?.range?.iri) {
    return "Property must have a range";
  } else {
    return "";
  }
}

async function addProperty() {
  let a = {
    path: {
      iri: "",
      name: "",
      scheme: { iri: "", name: "" },
      status: { iri: "", name: "" },
      type: []
    },
    range: {
      iri: "",
      name: "",
      scheme: { iri: "", name: "" },
      status: { iri: "", name: "" },
      type: []
    },
    rangeType: "UNKNOWN",
    required: false,
    unique: false,
    inherited: undefined,
    error: undefined
  } as SimpleProp;
  dmProperties.value.push(a);
  await update();
}

async function deleteProperty(index: number) {
  if (index >= 0 && index < dmProperties.value.length) {
    const newData = [];
    newData.push(...dmProperties.value);

    newData.splice(index, 1);
    dmProperties.value = newData;
    await update();
  }
}

function moveUp(index: number) {
  if (index > 0) {
    const newData = [];
    newData.push(...dmProperties.value);

    const tmp = newData[index];
    newData[index] = newData[index - 1];
    newData[index - 1] = tmp;

    dmProperties.value = newData;
  }
}

function moveDown(index: number) {
  if (index < dmProperties.value.length - 1) {
    const newData = [];
    newData.push(...dmProperties.value);

    const tmp = newData[index];
    newData[index] = newData[index + 1];
    newData[index + 1] = tmp;

    dmProperties.value = newData;
  }
}

async function getRangeType(iri: string) {
  const partial = await EntityService.getPartialEntity(iri, [RDF.TYPE]);
  const types = partial[RDF.TYPE];
  if (isArrayOf(types, isTTIriRef)) {
    if (types.some(t => t.iri == IM.CONCEPT)) return SHACL.CLASS;
    else if (types.some(t => t.iri == IM.CONCEPT_SET)) return SHACL.CLASS;
    else if (types.some(t => t.iri == RDFS.DATATYPE)) return SHACL.DATATYPE;
    else return SHACL.NODE;
  }
}

// Update/validation
async function update() {
  updateEntity();
  await validateEntity();
}

async function validateEntity() {
  if (updateValidity) await updateValidity(props.shape, editorEntity, valueVariableMap, key, invalid, validationErrorMessage);
  if (updateValidationCheckStatus) await updateValidationCheckStatus(key);
}

function updateEntity() {
  if (entityUpdate) {
    const deltas: TTEntity[] = [];
    const dmAllProperties = dmProperties.value.concat(dmPropertiesInherited.value);
    dmAllProperties.forEach((value, index) => {
      const p: TTEntity = {};
      let fullPath = {} as TTIriRef;
      let fullRange = {} as TTIriRef;

      if (value.path) fullPath = { iri: value.path.iri, name: value.path.name } as TTIriRef;
      if (value.range) fullRange = { iri: value.range.iri, name: value.range.name } as TTIriRef;

      p[SHACL.ORDER] = index;
      p[SHACL.PATH] = [fullPath];
      p[value.rangeType] = [fullRange];
      p[SHACL.MINCOUNT] = value.required ? 1 : 0;
      p[SHACL.MAXCOUNT] = value.unique ? 1 : 0;
      p[IM.INHERITED_FROM] = value.inherited;
      deltas.push(p);
    });
    const update: TTEntity = {};
    update[key] = deltas;

    entityUpdate(update);
  }
}
</script>

<style scoped>
.property-builder {
  flex: 1 1 auto;
}

.title-bar {
  display: flex;
  justify-content: center;
  gap: 0.25rem;
  width: 100%;
}

.required {
  color: var(--p-red-500);
}

.property-panel {
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-border-radius-lg);
  overflow-x: auto;
}

.property-panel-invalid {
  border-color: var(--p-red-500);
}

table {
  width: 100%;
  border-collapse: collapse;
}

th {
  padding: 0.25rem 0.375rem;
  border-bottom: 1px solid var(--p-content-border-color);
  color: var(--p-text-muted-color);
  font-size: 0.8125rem;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

td {
  padding: 0.1875rem 0.375rem;
  vertical-align: middle;
}

.property {
  border-bottom: 1px solid var(--p-content-border-color);
}

.property:hover {
  background: var(--p-content-hover-background);
}

.read-only {
  padding-left: 0.875rem;
}

.col-path,
.col-range {
  width: 50%;
}

.range-header,
.range-filter {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.range-header {
  justify-content: space-between;
}

.range-filter {
  font-weight: 400;
}

.col-flag {
  text-align: center;
}

.col-actions {
  text-align: right;
  white-space: nowrap;
}

.add-buttons {
  display: flex;
  gap: 0.5rem;
  padding: 0.25rem 0;
}

.field-invalid {
  border: 1px solid var(--p-red-500);
  border-radius: var(--p-border-radius-md);
}

.error-message-text {
  color: var(--p-red-500);
  font-size: 0.8125rem;
}
</style>
