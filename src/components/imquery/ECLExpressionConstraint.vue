<template>
  <div v-if="boolGroup">
    <BooleanEditor
      v-model:clause="match"
      v-model:group="group"
      v-model:parent="parent"
      :clauseType="'Match'"
      :eclQuery="true"
      :index="index"
      :operator="operator"
      :parentOperator="parentOperator as Bool"
      :parentType="'Match'"
      :rootBool="rootBool"
    />

    <div class="nested-match-container">
      <div v-for="(item, subIndex) in boolGroup" :key="item.uuid">
        <ECLExpressionConstraint
          v-model:exclude="boolGroup![subIndex].notExists"
          v-model:match="boolGroup![subIndex] as Query"
          v-model:parent="match"
          v-model:parentGroup="group"
          :activeInputId="activeInputId"
          :canCheck="boolGroup!.length > 2"
          :canUngroup="boolGroup!.length > 1 && !rootBool"
          :index="subIndex"
          :parentIndex="index"
          :parentOperator="operator"
          :rootBool="false"
          @activateInput="activeInputId = $event"
          @ungroup="onUngroup"
          @updateExclusion="onUpdateExclusion"
        />
      </div>
      <div>
        <Button class="add-button" data-testid="add-bool-concept-button" icon="fa-solid fa-plus" label="Add concept" type="button" @click.stop="addConcept()" />
      </div>
    </div>
    <div v-if="boolGroup" class="add-group">
      <Button
        class="add-button"
        data-testid="add-refinement-button"
        icon="fa-solid fa-plus"
        label="Add attribute to concept group"
        type="button"
        @click="addRefinement()"
      />
    </div>
    <div v-if="match.where && rootProperties">
      <span>With these attributes:</span>
      <ECLRefinement
        v-model:parent="match"
        v-model:where="match.where"
        :index="0"
        :isInAttributeGroup="isRoleGroup"
        :isValidPropertySearch="isValidPropertySearch"
        :parentIndex="0"
        :parentType="'Match'"
        :propertySearch="propertyFilter"
        :rootBool="true"
        :rootProperties="rootProperties"
      />
    </div>
  </div>
  <div v-else class="expression-constraint" @dragover="onDragOver($event, 'Match')" @drop="onDrop($event, match, parent, index, 'Match')">
    <div class="flex items-start">
      <Button
        draggable="true"
        icon="drag-icon fa-solid fa-grip-vertical"
        severity="secondary"
        text
        @dragend="onDragEnd()"
        @dragstart="onDragStart(match, parent, index, 'Match')"
      />
    </div>
    <div v-if="canCheck" class="group-checkbox">
      <Checkbox
        v-model="subgroupCheck"
        v-tooltip="`Select to add to a ${subOperator} subgroup`"
        :inputId="'group' + index"
        binary
        data-testid="group-checkbox"
        name="Group"
        @update:modelValue="onCheckGroupChange"
      />
      <Button v-if="canSubGroup" v-tooltip="`Click to create ${subOperator} subgroup from checked entries`" label="{}" text @click.stop="createSubgroup()" />
    </div>
    <div v-else-if="canUngroup">
      <Button v-tooltip="`Click to revert to  ${subOperator}`" label="}{" text @click.stop="ungroup()" />
    </div>

    <div v-if="parentOperator" class="flex shrink-0 flex-row items-start gap-1">
      <div>
        <Select
          :class="'operator-selector'"
          :modelValue="parentOperator"
          :options="getBooleanOptions('match', index)"
          option-label="label"
          option-value="value"
          @update:modelValue="updateOperator"
        >
          <template #option="slotProps">
            <div v-tooltip="slotProps.option.tooltip" class="dropdown-labels flex items-center">
              <div>{{ slotProps.option.label }}</div>
            </div>
          </template>
        </Select>
      </div>
      <div>
        <Select
          :class="'exclusion-selector'"
          :disabled="parentGroup.length > 0 && (!parentGroup.includes(index) || parentGroup.length === 1)"
          :modelValue="exclude"
          :options="getExclusionOptions()"
          data-testid="operator-selector"
          option-label="label"
          option-value="value"
          @update:modelValue="updateExclusion"
        >
          <template #option="slotProps">
            <div v-tooltip="slotProps.option.tooltip" class="dropdown-labels flex items-center" style="min-height: 1rem">
              <div>{{ slotProps.option.label }}</div>
            </div>
          </template>
        </Select>
      </div>
    </div>

    <div v-if="match.is">
      <div class="instance-of">
        <div class="concept-selector-container">
          <div class="is-list">
            <Select
              :modelValue="match.is.entails ?? ''"
              :options="ConstraintOperatorOptions"
              data-testid="list-entailment-select"
              option-label="label"
              option-value="value"
              style="width: 5.5rem"
              @update:modelValue="updateEntailment"
            >
              <template #value>
                <div class="flex items-center">
                  <div>{{ match.is.entails || "--" }}</div>
                </div>
              </template>
              <template #option="slotProps">
                <div v-tooltip="slotProps.option.tooltip" class="flex items-center" style="min-height: 1rem">
                  <div>{{ slotProps.option.label }}</div>
                </div>
              </template>
            </Select>
            <div class="is-list-entries">
              <template v-for="(concept, rowIndex) in concepts" :key="concept.iri">
                <div
                  :class="{ 'hierarchy-selected': editingIndex !== concept.index && match.is && hierarchy?.isAnchor(match.is, concept.iri) }"
                  class="is-list-entry"
                  data-testid="list-concept"
                >
                  <template v-if="editingIndex === concept.index">
                    <div class="is-list-editor" @keydown.esc.stop="cancelEdit()">
                      <ConceptSelector
                        :key="editKey"
                        :ref="setEditSelector"
                        v-model:node="editNode"
                        :parent="parent"
                        :showEntailment="false"
                        @update-match="onEditSelected"
                      />
                    </div>
                    <Button
                      v-tooltip="'Cancel edit'"
                      data-testid="cancel-edit-concept-button"
                      icon="fa-solid fa-xmark"
                      severity="secondary"
                      text
                      @click.stop="cancelEdit()"
                    />
                  </template>
                  <template v-else>
                    <div class="concept-term">
                      <IMViewerLink :action="hierarchy ? 'emit' : 'view'" :iri="concept.iri" :label="concept.name" @clicked="showHierarchy(concept)" />
                      <span v-if="inactive" class="concept-inactive" data-testid="concept-inactive">inactive</span>
                    </div>
                    <Button
                      v-tooltip="'Change concept'"
                      data-testid="edit-concept-button"
                      icon="fa-solid fa-pen"
                      severity="secondary"
                      text
                      @click.stop="startEdit(concept)"
                    />
                    <Button
                      v-tooltip="'Remove clause'"
                      data-testid="remove-from-list-button"
                      icon="fa-solid fa-xmark"
                      severity="secondary"
                      text
                      @click.stop="removeConcept()"
                    />
                  </template>
                  <Button
                    v-if="rowIndex === 0 && match.is.invalid"
                    v-tooltip="'Value is invalid for property'"
                    data-testid="invalid-concept-warning"
                    icon="fa-solid fa-exclamation"
                    severity="danger"
                  />
                </div>
                <div class="is-list-actions">
                  <Button
                    v-if="rowIndex === 0"
                    class="add-button"
                    data-testid="add-refinement-button"
                    icon="fa-solid fa-plus"
                    label="attribute"
                    type="button"
                    @click="addRefinement()"
                  />
                  <Button
                    v-if="rowIndex === concepts.length - 1 && !adding"
                    class="add-button"
                    data-testid="add-to-list-button"
                    icon="fa-solid fa-plus"
                    label="to list"
                    type="button"
                    @click="addIn()"
                  />
                </div>
              </template>
              <template v-if="!hasConcept">
                <div class="is-list-entry" data-testid="empty-concept-row">
                  <div class="is-list-editor">
                    <ConceptSelector ref="conceptSelector" v-model:node="match.is" :parent="parent" :showEntailment="false" @update-match="updateMatch" />
                  </div>
                  <Button
                    v-tooltip="'Remove clause'"
                    data-testid="remove-empty-concept-button"
                    icon="fa-solid fa-xmark"
                    severity="secondary"
                    text
                    @click.stop="deleteMatch()"
                  />
                  <Button v-if="match.is.invalid" v-tooltip="'Value is invalid for property'" icon="fa-solid fa-exclamation" severity="danger" />
                </div>
                <div class="is-list-actions">
                  <Button
                    class="add-button"
                    data-testid="add-refinement-button"
                    icon="fa-solid fa-plus"
                    label="attribute"
                    type="button"
                    @click="addRefinement()"
                  />
                </div>
              </template>
              <template v-if="adding">
                <div class="is-list-entry" data-testid="draft-concept-row">
                  <div class="is-list-editor">
                    <ConceptSelector
                      :key="draftKey"
                      ref="draftSelector"
                      v-model:node="draftNode"
                      :parent="parent"
                      :showEntailment="false"
                      @update-match="onDraftSelected"
                    />
                  </div>
                  <Button
                    v-tooltip="'Cancel'"
                    data-testid="cancel-add-to-list-button"
                    icon="fa-solid fa-xmark"
                    severity="secondary"
                    text
                    @click.stop="cancelIn()"
                  />
                </div>
                <div class="is-list-actions" />
              </template>
            </div>
          </div>
        </div>
      </div>
      <div v-if="match.where && rootProperties">
        <div class="attributes-header">
          <span>With these attributes:</span>
          <div class="entailed-query-option">
            <Checkbox
              v-model="entailedQuery"
              v-tooltip="`Select if you wish descendants of the full expression to be included`"
              :inputId="'entailed-query-' + match.uuid"
              binary
              name="Include Descendants of filtered concepts"
              @update:modelValue="onChangeEntailedQuery"
            />
            <label :for="'entailed-query-' + match.uuid">Include Descendants of filtered concepts</label>
          </div>
        </div>
        <ECLRefinement
          v-model:parent="match"
          v-model:where="match.where"
          :index="0"
          :isInAttributeGroup="isRoleGroup"
          :isValidPropertySearch="isValidPropertySearch"
          :parentIndex="0"
          :parentType="'Match'"
          :propertySearch="propertyFilter"
          :rootBool="true"
          :rootProperties="rootProperties"
          @rationaliseWheres="rationaliseWheres"
          @refinement="onRefinementAdded"
        />
      </div>
    </div>
  </div>
  <div v-if="rootBool && !boolGroup">
    <Button class="add-button" data-testid="add-bool-concept-button" icon="fa-solid fa-plus" label="Add concept" type="button" @click.stop="addConcept()" />
  </div>
</template>

<script lang="ts">
import { ref as moduleRef } from "vue";

const pendingFocusUuid = moduleRef<string | undefined>();
</script>

<script lang="ts" setup>
import { v4 } from "uuid";
import { Ref, computed, inject, nextTick, onMounted, ref, watch } from "vue";
import { Bool, Entail, IM, QUERY } from "@endeavour/vue-library/enums";
import { type Node, Query, type QueryRequest, type TTIriRef, type Where } from "@endeavour/vue-library/models";
import Button from "primevue/button";
import BooleanEditor from "@/components/imquery/BooleanEditor.vue";
import ECLRefinement from "@/components/imquery/ECLRefinement.vue";
import IMViewerLink from "@/components/shared/IMViewerLink.vue";
import { onDragEnd, onDragOver, onDragStart, onDrop } from "@/composables/useDragContext";
import { ConstraintOperatorOptions } from "@/constants";
import {
  addConceptToGroup,
  checkGroupChange,
  createNewBoolGroup,
  getBoolGroup,
  getBooleanOperator,
  getBooleanOptions,
  getExclusionOptions,
  getIsRoleGroup,
  insertSiblingClause,
  manageRoleGroup,
  removeSubgroup,
  updateFocusConcepts
} from "@/helpers/buildQuery";
import injectionKeys from "@/injectionKeys/injectionKeys";
import { EntityService, QueryService } from "@/services";
import ConceptSelector from "./ConceptSelector.vue";

interface Props {
  index: number;
  parentOperator?: string;
  rootBool: boolean;
  includeSubtypes?: boolean;
  canCheck?: boolean;
  canUngroup?: boolean;
  parentIndex: number;
  autoFocus?: boolean;
}
type BooleanOperator = "and" | "or";
const props = defineProps<Props>();
const match = defineModel<Query>("match", { default: () => ({}) });
const parent = defineModel<Query | undefined>("parent") as Ref<Query | undefined>;
const parentGroup = defineModel<number[]>("parentGroup", { default: () => [] });
const activeInputId = defineModel<string>("activeInputId", { default: "" });
const exclude = defineModel<boolean>("exclude", { default: false });
const group: Ref<number[]> = ref([]);
const emit = defineEmits<{
  (e: "updateBool"): void;
  (e: "activateInput", value: string): void;
  (e: "includeSubtypesChanged"): void;
  (e: "ungroup"): void;
  (e: "updateExclusion"): void;
}>();
// Provided by the ECL builder so that a concept link shows the concept's position in the hierarchy panel
const hierarchy = inject(injectionKeys.eclHierarchy, undefined);
const isRoleGroup = computed(() => getIsRoleGroup(match.value.where));
const entailedQuery: Ref<boolean> = ref(false);
const propertySearch: Ref<QueryRequest | undefined> = ref(undefined);
const isValidPropertySearch: Ref<QueryRequest | undefined> = ref(undefined);
const propertyFilter: Ref<QueryRequest | undefined> = ref(undefined);
const rootProperties: Ref<string[]> = ref([]);
const subgroupCheck: Ref<boolean> = computed(() => parentGroup.value.includes(props.index));
const focusConcepts: Ref<TTIriRef[]> = ref([]);
const focusIris: Ref<string[]> = ref([]);
const operator = computed(() => {
  return getBooleanOperator("Match", match.value);
});
const canSubGroup = computed(() => {
  return parentGroup.value.length > 1;
});
const boolGroup = computed(() => {
  return getBoolGroup("Match", match.value);
});
const conceptSelector = ref<{ focus: () => void } | null>(null);
const draftSelector = ref<{ focus: () => void } | null>(null);
const adding = ref(false);
const draftNode: Ref<Node> = ref({} as Node);
const draftKey = ref(0);
let editSelector: { focus: () => void } | null = null;
function setEditSelector(el: unknown) {
  editSelector = (el as { focus: () => void } | null) ?? null;
}
/** Set (always 0) while the clause's concept is being changed in its own ConceptSelector */
const editingIndex: Ref<number | undefined> = ref();
const editNode: Ref<Node> = ref({} as Node);
const editKey = ref(0);
/** The clause's concept as a row (a clause holds one concept in is.iri; further concepts are sibling clauses) */
type ConceptRow = { iri: string; name?: string; index: number };
const concepts = computed<ConceptRow[]>(() => {
  const is = match.value.is;
  if (!is) return [];
  return is.iri ? [{ iri: is.iri, name: is.name, index: 0 }] : [];
});
const hasConcept = computed(() => concepts.value.length > 0);
/** True when the clause's concept has the inactive status; shown as a grey "inactive" after its term */
const inactive = ref(false);
watch(
  () => match.value.is?.iri,
  async iri => {
    inactive.value = false;
    if (!iri) return;
    try {
      const entity = await EntityService.getPartialEntity(iri, [IM.HAS_STATUS]);
      // Ignore the answer if the concept changed while it was being fetched
      if (iri !== match.value.is?.iri) return;
      const status = entity?.[IM.HAS_STATUS];
      const statusRef = (Array.isArray(status) ? status[0] : status) as { iri?: string } | undefined;
      inactive.value = statusRef?.iri === IM.INACTIVE;
    } catch (error) {
      console.error(`Failed to get the status of ${iri}`, error);
    }
  },
  { immediate: true }
);
const subOperator = computed(() => {
  if (props.parentOperator === Bool.or) return "AND";
  else return "OR";
});

onMounted(() => {
  init();
  if (props.autoFocus || (pendingFocusUuid.value && pendingFocusUuid.value === match.value.uuid)) claimFocus();
});

// Handles focus requests for instances that are already mounted (e.g. passed down from a parent bool group)
watch(pendingFocusUuid, uuid => {
  if (uuid && uuid === match.value.uuid) claimFocus();
});
function onRefinementAdded() {
  if (!entailedQuery.value) {
    match.value.entailment = Entail.descendantsOrSelfOf;
    entailedQuery.value = true;
  }
}
function onChangeEntailedQuery(val: boolean) {
  entailedQuery.value = val;
  if (entailedQuery.value) {
    match.value.entailment = Entail.descendantsOrSelfOf;
  } else delete match.value.entailment;
}

function updateOperator() {
  const query = parent.value as Query;
  if (query.or) {
    query.and = query.or;
    delete query.or;
  } else {
    query.or = query.and;
    delete query.and;
  }
}

function showHierarchy(concept: { iri?: string; name?: string }) {
  const node = match.value.is;
  if (!hierarchy || !node || !concept.iri) return;
  const anchorIri = concept.iri;
  hierarchy.showHierarchy({
    node,
    iri: anchorIri,
    name: concept.name
  });
}

function claimFocus() {
  pendingFocusUuid.value = undefined;
  if (match.value.is && !hasConcept.value) nextTick(() => conceptSelector.value?.focus());
  else if (boolGroup.value?.length) pendingFocusUuid.value = boolGroup.value[0].uuid;
}

watch(isRoleGroup, (newValue, oldValue) => {
  if (newValue != oldValue) {
    if (match.value.where) {
      manageRoleGroup(match.value.where, newValue);
    }
  }
});
function createSubgroup() {
  createNewBoolGroup(parent.value as Query, parentGroup.value);
  parentGroup.value = [];
}
function onUngroup() {
  removeSubgroup(match.value, parent.value as Where, props.index);
  group.value = [];
}

function ungroup() {
  emit("ungroup");
}

function init() {
  if (!match.value.uuid) match.value.uuid = v4();
  if (!match.value.or && !match.value.and && !match.value.is) {
    match.value.is = { entails: Entail.descendantsOrSelfOf } as Node;
  }
  if (match.value.entailment) {
    entailedQuery.value = true;
  }
  maintainFocusConcepts();
}

function addIn() {
  if (!hasConcept.value) return;
  cancelEdit();
  draftNode.value = {} as Node;
  draftKey.value++;
  adding.value = true;
  nextTick(() => draftSelector.value?.focus());
}

/** Adds the picked concept as a new clause after this one (in the parent's or list, or by making this clause an or group) */
function onDraftSelected() {
  if (!adding.value || !match.value.is || !draftNode.value.iri) return;
  const concept = { iri: draftNode.value.iri, name: draftNode.value.name };
  adding.value = false;
  draftNode.value = {} as Node;
  if (!insertSiblingClause(parent.value ?? match.value, match.value.is, concept, "after")) return;
  maintainFocusConcepts();
}

function cancelIn() {
  adding.value = false;
  draftNode.value = {} as Node;
}

/** A clause holds a single concept, so removing it removes the clause */
function removeConcept() {
  cancelEdit();
  deleteMatch();
}

function startEdit(concept: ConceptRow) {
  cancelIn();
  editNode.value = { iri: concept.iri, name: concept.name } as Node;
  editKey.value++;
  editingIndex.value = concept.index;
  nextTick(() => editSelector?.focus());
}

function onEditSelected() {
  const is = match.value.is;
  const concept = { iri: editNode.value.iri, name: editNode.value.name };
  if (!is || editingIndex.value === undefined || !concept.iri) return;
  const oldIri = is.iri;
  const wasAnchor = !!oldIri && !!hierarchy?.isAnchor(is, oldIri);
  cancelEdit();
  if (concept.iri === oldIri) return;
  is.iri = concept.iri;
  if (concept.name) is.name = concept.name;
  else delete is.name;
  maintainFocusConcepts();
  if (wasAnchor) showHierarchy(concept);
}

function cancelEdit() {
  editingIndex.value = undefined;
  editNode.value = {} as Node;
}

function updateEntailment(value: string) {
  if (!match.value.is) return;
  if (value) match.value.is.entails = value as Entail;
  else delete match.value.is.entails;
}

function addConcept() {
  addConceptToGroup(match.value);
  if (match.value.is) {
    pendingFocusUuid.value = match.value.uuid;
    nextTick(() => conceptSelector.value?.focus());
  } else {
    const items = match.value.or ?? match.value.and;
    pendingFocusUuid.value = items?.[items.length - 1]?.uuid;
  }
  maintainFocusConcepts();
}
function updateExclusion() {
  exclude.value = !exclude.value;
  emit("updateExclusion");
}
function onUpdateExclusion() {
  if (match.value.and && match.value.and.length === 2) {
    if (match.value.and[0].or && !match.value.and[1].notExists) {
      match.value.or = [];
      match.value.or.push(...match.value.and[0].or);
      match.value.or.push(match.value.and[1]);
      delete match.value.and;
    }
  }
}

function updateMatch() {
  maintainFocusConcepts();
}

function rationaliseWheres() {
  if (match.value.where) {
    if (match.value.where.or) {
      if (match.value.where.or.length === 1) match.value.where = match.value.where.or[0];
    } else if (match.value.where.and) {
      if (match.value.where.and.length === 1) match.value.where = match.value.where.and[0];
    } else if (!match.value.where.is) delete match.value.where;
  }
}

function deleteMatch() {
  if (!props.parentOperator) {
    delete match.value.is;
    maintainFocusConcepts();
    return;
  }
  if (parent.value) {
    const operator = props.parentOperator as keyof Query;
    if (parent.value[operator]) {
      (parent.value[operator] as Query[]).splice(props.index, 1);
    }
  }
}

function maintainFocusConcepts() {
  focusIris.value = updateFocusConcepts(match.value);
  focusConcepts.value = focusIris.value.map(iri => ({ iri }));
  if (match.value.where) {
    updateQueryForPropertySearch();
    updateIsValidPropertySearch();
  }
}

function addRefinement() {
  if (!propertySearch.value) {
    updateQueryForPropertySearch();
    updateIsValidPropertySearch();
  }
  const where = { uuid: v4(), entails: Entail.descendantsOrSelfOf, is: [{ entails: Entail.descendantsOrSelfOf }] } as Where;
  if (match.value.where) {
    if (match.value.where.and) match.value.where.and.push(where);
    else if (match.value.where.or) match.value.where.or.push(where);
    else {
      const boolWhere = { uuid: v4() } as Where;
      boolWhere.and = [match.value.where];
      boolWhere.and.push(where);
      match.value.where = boolWhere;
    }
  } else match.value.where = where;
}

function onCheckGroupChange(e: any) {
  checkGroupChange(e, parentGroup.value, props.index);
}

function updateIsValidPropertySearch() {
  if (focusConcepts.value.length > 0) {
    isValidPropertySearch.value = {
      query: { iri: QUERY.IS_VALID_PROPERTY },
      argument: [
        {
          parameter: "concept",
          valueIriList: focusConcepts.value
        }
      ]
    } as QueryRequest;
  } else {
    isValidPropertySearch.value = {
      query: { iri: QUERY.IS_VALID_DESCENDANT },
      argument: [
        {
          parameter: "parent",
          valueIriList: [{ iri: "http://snomed.info/sct#410662002" }]
        }
      ]
    } as QueryRequest;
  }
}
async function updateQueryForPropertySearch() {
  if (!propertySearch.value) {
    if (focusConcepts.value.length > 0) {
      propertySearch.value = {
        query: { iri: QUERY.ALLOWABLE_PROPERTIES },
        argument: [
          {
            parameter: "this",
            valueIriList: focusConcepts.value
          }
        ]
      } as QueryRequest;
    } else {
      propertySearch.value = {
        query: { iri: QUERY.GET_DESCENDANTS },
        argument: [
          {
            parameter: "this",
            valueIriList: [{ iri: "http://snomed.info/sct#410662002" }]
          }
        ]
      } as QueryRequest;
    }
    const allowableProperties = await QueryService.queryIM(propertySearch.value);
    if (allowableProperties.entities) {
      rootProperties.value = allowableProperties.entities.map(e => e.iri);
    }
    propertyFilter.value = {
      query: { iri: QUERY.ENTITY_FILTER },
      argument: [
        {
          parameter: "entities",
          valueIriList: allowableProperties.entities
        }
      ]
    } as QueryRequest;
  }
}
</script>

<style scoped>
.add-button {
  color: #444444;
  background-color: #f0f0f0; /* greyish default */
  border: 1px solid #ccc;
  border-radius: 6px;
  padding: 0.25rem 0.6rem;
  cursor: pointer;
  transition: background-color 0.2s ease;
}
.add-button:hover,
.add-button:focus {
  background-color: #a5d6a7;
}

.nested-match-container {
  display: flex;
  width: 100%;
  box-sizing: border-box;
  flex-direction: column;
  flex: 1 1 0;
  min-width: 0;
  gap: 0.25rem;
  padding: 0.25rem 0.4rem;
  border: #488bc230 1px solid;
  border-radius: 5px;
  background-color: #488bc210;
  margin: 0.25rem 0;
  font-size: 1rem;
}
.exclusion-selector {
  max-height: 10vh;
  width: 7.5rem;
}

.expression-constraint {
  width: 100%;
  display: flex;
  box-sizing: border-box;
  flex-direction: row;
  flex: 1 1 0;
  min-width: 0;
  align-items: flex-start;
  gap: 0.25rem;
  padding: 0.2rem 0.4rem;
  border: #488bc230 1px solid;
  border-radius: 5px;
  background-color: #488bc210;
  margin: 0;
  font-size: 1rem;
}

/* Compact controls so each clause row is about one input high */
.expression-constraint :deep(.p-button) {
  padding-block: 0.2rem;
}
.expression-constraint :deep(.p-button.p-button-icon-only) {
  width: 2rem;
  height: 2rem;
}
.expression-constraint :deep(.p-select-label),
.expression-constraint :deep(.p-inputtext) {
  padding-block: 0.25rem;
}

.attributes-header {
  display: flex;
  flex-flow: row wrap;
  align-items: center;
  gap: 1.5rem;
  margin: 0.25rem 0;
}
.entailed-query-option {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.entailed-query-option label {
  cursor: pointer;
}

.instance-of {
  display: flex;
  flex: 1;
  gap: 0.5rem;
  align-items: center;
}

.group-checkbox {
  display: flex;
  flex-flow: column nowrap;
  padding-top: 0.25rem;
  align-items: start;
}
.group-checkbox label {
  font-size: 1rem;
  line-height: 1.25rem;
  font-weight: normal;
}

.concept-selector-container {
  flex: 1 1 0;
  min-width: 70vw;
}

.is-list {
  display: flex;
  flex-flow: row nowrap;
  align-items: flex-start;
  gap: 0.5rem;
}

/* entries column | actions column, so the attribute button lines up with the first row and "to list" with the last */
.is-list-entries {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 0.5rem;
  row-gap: 0.125rem;
  align-items: center;
  flex: 1 1 0;
  min-width: 0;
}

.is-list-entry {
  display: flex;
  flex-flow: row nowrap;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
  min-height: 2rem;
}

.concept-term {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
}
/* Keep the term at its own width so "inactive" sits right after it */
.concept-term > :deep(.p-button-link) {
  flex: 0 1 auto;
}
.concept-inactive {
  color: var(--p-text-muted-color, #888888);
  font-size: 0.85rem;
  font-style: italic;
  white-space: nowrap;
}

.is-list-editor {
  flex: 1 1 auto;
  min-width: 0;
}

.is-list-actions {
  display: flex;
  flex-flow: row nowrap;
  justify-content: flex-end;
  gap: 4px;
}

.is-list-entry.hierarchy-selected {
  border-radius: 4px;
  background: color-mix(in srgb, var(--p-primary-color) 15%, transparent);
}

.add-group {
  display: flex;
  flex-flow: row wrap;
  justify-content: flex-start;
  gap: 4px;
  padding: 2px 0 0 4px;
}

::v-deep(.operator-selector .p-select-label) {
  font-size: 0.85rem;
  padding-right: 0;
  margin-right: 0;
}

::v-deep(.operator-selector .p-select-dropdown) {
  padding-left: 0;
  margin-left: 0;
}

::v-deep(.operator-selector-not .p-select-label) {
  color: var(--p-red-500) !important;
  font-size: 0.85rem;
}
</style>
