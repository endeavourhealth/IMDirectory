<template>
  <ProgressSpinner v-if="loading" />
  <Dialog
    v-if="!eclConversionError.error && !loading"
    id="ecl-builder-dialog"
    :auto-z-index="true"
    :closable="false"
    :contentStyle="{ flex: '1 1 auto', display: 'flex', minHeight: 0, overflow: 'hidden' }"
    :maximizable="true"
    :modal="true"
    :style="{
      minWidth: '90vw',
      height: '90vh',
      display: 'flex',
      flexFlow: 'column nowrap'
    }"
    :visible="showDialog"
  >
    <template #header>
      <div class="ecl-builder-dialog-header">
        <strong>ECL Builder:</strong>
        <Button icon="fa-regular fa-circle-question" rounded-sm text @click="toggle" />
        <Popover ref="op">Select or drag and drop for grouping</Popover>
      </div>
    </template>
    <div id="builder-string-container">
      <div v-if="!previewECL" id="query-builder-container" :class="{ 'with-hierarchy': hierarchyIri }">
        <div :aria-busy="optimising" class="builder-editor">
          <div v-if="optimising" class="optimising-overlay" data-testid="ecl-optimising-overlay" role="status">
            <ProgressSpinner strokeWidth="4" style="width: 3rem; height: 3rem" />
            <strong>Optimising definition…</strong>
            <small>Removing duplicates and flattening boolean expressions. This may take several seconds for large sets.</small>
          </div>
          <ProgressSpinner v-if="loading" />
          <ECLExpressionConstraint v-else v-model:match="build" :autoFocus="true" :index="0" :parentIndex="0" :rootBool="true" />
          <div v-if="build.where">
            <span class="subtypes-checkbox">Include un-inferred subtypes of the concepts found in this expression </span>
            <Checkbox v-model="checkIncludeSubtypes" v-tooltip="'Select if subtypes are not needed'" :inputId="'subtypeCheck'" binary name="subtypeCheck" />
          </div>

          <small v-if="!build.or && !build.and && !build.where && !build.is && !loading" style="color: red">
            *Move pointer over panel above to add concepts, refinements and groups.
          </small>
        </div>
        <div v-if="hierarchyIri" class="hierarchy-panel" data-testid="ecl-builder-hierarchy">
          <div class="panel-header">
            <div class="panel-heading">
              <span class="panel-title">Hierarchy</span>
              <small v-if="hierarchyAnchor" class="panel-subtitle" data-testid="hierarchy-anchor">
                Add concepts to the list before {{ hierarchyAnchor.name ?? hierarchyAnchor.iri }}
              </small>
            </div>
            <Button
              v-tooltip="'Close hierarchy'"
              data-testid="close-hierarchy-button"
              icon="fa-solid fa-xmark"
              rounded
              severity="secondary"
              size="small"
              text
              @click="closeHierarchy"
            />
          </div>
          <div class="hierarchy-content">
            <SecondaryTree
              :entityIri="hierarchyIri"
              :showSelect="!!hierarchyAnchor"
              @on-select="addFromHierarchy"
              @row-clicked="navigateHierarchy"
              @row-control-clicked="openInNewTab"
            />
          </div>
        </div>
      </div>
      <div v-if="previewECL" id="build-string-container">
        <Panel header="Output">
          <div class="field-checkbox">
            <Checkbox v-model="includeTerms" :binary="true" inputId="includeTerms" />
            <label for="includeTerms">Include terms</label>
          </div>
          <div class="string-copy-container">
            <div v-if="eclStringError.error" class="output-string" style="color: red">Error generating ecl text. Please check your inputs are correct.</div>
            <pre v-else class="output-string">{{ queryString }}</pre>
            <Button
              v-clipboard:copy="copyToClipboard()"
              v-clipboard:error="onCopyError"
              v-clipboard:success="onCopy"
              v-tooltip.left="'Copy to clipboard'"
              :disabled="eclConversionError.error"
              icon="fa-solid fa-copy"
            />
          </div>
        </Panel>
      </div>
    </div>
    <template #footer>
      <Button data-testid="cancel-ecl-builder-button" icon="fa-solid fa-xmark" label="Cancel" severity="secondary" @click="closeBuilderDialog" />
      <Button :disabled="optimising" :label="!previewECL ? 'PreviewECL' : 'Show editor'" data-testid="ecl-preview-button" severity="info" @click="preview" />
      <Button
        v-tooltip.top="'Add another set\'s definition to this one as an alternative (or)'"
        :disabled="optimising"
        :loading="importing"
        data-testid="ecl-import-set-button"
        icon="fa-solid fa-file-import"
        label="Import set"
        severity="secondary"
        @click="showImportDialog = true"
      />
      <Button :disabled="optimising" data-testid="ecl-validate-button" label="Validate model" severity="help" @click="validateBuild" />
      <Button
        v-if="setIri && isDefined"
        v-tooltip.top="'Compare the members generated by this definition with the saved members'"
        :disabled="optimising"
        data-testid="ecl-compare-members-button"
        icon="fa-solid fa-code-compare"
        label="Compare with saved"
        severity="info"
        @click="compareMembers"
      />
      <Button
        v-if="isDefined"
        v-tooltip.top="'Remove duplicates and flatten duplicate boolean expressions'"
        :disabled="importing"
        :label="optimising ? 'Optimising…' : 'Optimise definition'"
        :loading="optimising"
        data-testid="ecl-optimise-button"
        icon="fa-solid fa-code-compare"
        severity="secondary"
        @click="optimiseDefinition"
      />
      <Button :disabled="optimising" class="p-button-primary" data-testid="ecl-ok-button" icon="fa-solid fa-check" label="OK" @click="submit" />
    </template>
  </Dialog>

  <DirectorySearchDialog
    v-if="showImportDialog"
    v-model:showDialog="showImportDialog"
    :imQuery="setSearchQuery"
    :rootEntities="[IM.FOLDER_QUERY_CONCEPT_SETS]"
    data-testid="ecl-import-set-dialog"
    @cancel="showImportDialog = false"
    @update:selected="importSet"
  />

  <MembersComparison
    v-if="showComparison && setIri && comparisonQuery"
    :query="comparisonQuery"
    :setIri="setIri"
    @addMember="onAddMember"
    @closeDialog="showComparison = false"
  />
</template>

<script lang="ts" setup>
import { cloneDeep } from "lodash-es";
import { Ref, computed, onMounted, provide, readonly, ref, shallowRef, toRaw, watch } from "vue";
import { AlertDialog } from "@endeavour/vue-library/components";
import { useCopyToClipboard } from "@endeavour/vue-library/composables";
import { IM, ToastSeverity } from "@endeavour/vue-library/enums";
import { isObjectHasKeys } from "@endeavour/vue-library/helpers";
import { type Node, type Query, type QueryRequest, type SearchResultSummary } from "@endeavour/vue-library/models";
import { useDialogStore } from "@endeavour/vue-library/stores";
import type { TreeNode } from "primevue/treenode";
import { useDialog } from "primevue/usedialog";
import { useToast } from "primevue/usetoast";
import ECLExpressionConstraint from "@/components/imquery/ECLExpressionConstraint.vue";
import MembersComparison from "@/components/imquery/MembersComparison.vue";
import SecondaryTree from "@/components/shared/SecondaryTree.vue";
import DirectorySearchDialog from "@/components/shared/dialogs/DirectorySearchDialog.vue";
import { useDirectService } from "@/composables/useDirectService";
import { useEclValidator } from "@/composables/useEclValidator";
import { type ComparedMember, addMemberToDefinition } from "@/helpers/MemberComparison";
import { findIsByIri, hasDefinition, insertSiblingClause, mergeQuery, removeEmptyValueNodes } from "@/helpers/buildQuery";
import injectionKeys, { type EclHierarchyAnchor } from "@/injectionKeys/injectionKeys";
import EclService from "@/services/EclService";
import QueryService from "@/services/QueryService";
import SetService from "@/services/SetService";

interface Props {
  showDialog?: boolean;
  showNames?: boolean;
  query?: Query;
  /** Iri of the saved concept set being edited. Enables comparing the built definition's members with the saved members. */
  setIri?: string;
}
const props = defineProps<Props>();
const emit = defineEmits<{
  eclSubmitted: [payload: Query];
  eclConversionError: [payload: { error: boolean; message: string }];
  closeDialog: [];
}>();

const dialogStore = useDialogStore();
const checkIncludeSubtypes = ref(false);
const dynamicDialog = useDialog();
const activeInputId = ref("");
const build: Ref<Query> = ref({});
const includeTerms = ref(true);
const forceValidation = ref(false);
const queryString = ref("");
const { copyToClipboard, onCopy, onCopyError } = useCopyToClipboard(queryString);
const { showValidationMessage, showVerificationDialog } = useEclValidator();
const previewECL = ref(false);
const eclConversionError: Ref<{ error: boolean; message: string }> = ref({ error: false, message: "" });
const eclStringError: Ref<{ error: boolean; message: string }> = ref({ error: false, message: "" });
const loading = ref(true);
const childLoadingState: Ref<any> = ref({});
const wasDraggedAndDropped = ref(false);
const op = ref();
const group: Ref<number[]> = ref([]);
const showComparison = ref(false);
const comparisonQuery: Ref<Query | undefined> = ref();
const isDefined = computed(() => hasDefinition(build.value));
const toast = useToast();
const showImportDialog = ref(false);
const importing = ref(false);
/** True while the definition is being optimised (duplicates removed and booleans flattened) on the server */
const optimising = ref(false);
/** Active or draft concept sets and value sets, for the import set dialog */
const setSearchQuery = {
  query: {
    or: [IM.CONCEPT_SET, IM.VALUE_SET].map(type => ({
      typeOf: { iri: type },
      where: { iri: IM.HAS_STATUS, is: [{ iri: IM.ACTIVE }, { iri: IM.DRAFT }] }
    }))
  }
} as QueryRequest;
provide("wasDraggedAndDropped", wasDraggedAndDropped);
provide("includeTerms", readonly(includeTerms));
provide("forceValidation", readonly(forceValidation));
provide("childLoadingState", childLoadingState);
/** Iri of the concept whose position is shown in the hierarchy panel, set by clicking a concept link in the editor */
const hierarchyIri: Ref<string | undefined> = ref();
/** The editor concept the hierarchy was opened from. Concepts selected in the hierarchy are added as its siblings. */
const hierarchyAnchor = shallowRef<EclHierarchyAnchor | undefined>();
const directService = useDirectService();
provide(injectionKeys.eclHierarchy, { isAnchor, showHierarchy });

watch(
  () => cloneDeep(childLoadingState.value),
  async newValue => {
    if (Object.values(newValue).every(item => item === true)) await generateQueryString();
  }
);
watch(
  () => props.showDialog,
  val => {
    if (val) init();
  }
);

watch(includeTerms, async () => await generateQueryString());

onMounted(async () => {
  await init();
});

function toggle(event: any) {
  op.value.toggle(event);
}

function showHierarchy(anchor: EclHierarchyAnchor): void {
  hierarchyAnchor.value = anchor;
  hierarchyIri.value = anchor.iri;
}

function isAnchor(node: Node, iri: string): boolean {
  const anchor = hierarchyAnchor.value;
  return !!anchor && anchor.iri === iri && toRaw(anchor.node) === toRaw(node);
}

/** Moves the hierarchy to another concept, keeping the editor concept new siblings are added to */
function navigateHierarchy(iri: string): void {
  hierarchyIri.value = iri;
}

function closeHierarchy(): void {
  hierarchyIri.value = undefined;
  hierarchyAnchor.value = undefined;
}

/** Picks from the hierarchy run one at a time, so a pick made while the previous one is being tidied is not lost */
let hierarchyAdds: Promise<void> = Promise.resolve();

function addFromHierarchy(treeNode: TreeNode): Promise<void> {
  hierarchyAdds = hierarchyAdds.then(() => addHierarchyConcept(treeNode)).catch(error => console.error("Failed to add concept from hierarchy", error));
  return hierarchyAdds;
}

async function addHierarchyConcept(treeNode: TreeNode): Promise<void> {
  const anchor = hierarchyAnchor.value;
  if (!anchor || !treeNode.key) return;
  if (!build.value) {
    hierarchyAnchor.value = undefined;
    return;
  }
  if (!containsNode(build.value, anchor.node)) {
    insertSiblingClause(build.value, undefined, { iri: treeNode.key, name: treeNode.label });
  } else insertSiblingClause(build.value, anchor.node, { iri: treeNode.key, name: treeNode.label });
}

function containsNode(root: unknown, target: Node, visited = new Set<unknown>()): boolean {
  const rawRoot = toRaw(root);
  if (rawRoot === toRaw(target)) return true;
  if (!rawRoot || typeof rawRoot !== "object" || visited.has(rawRoot)) return false;
  visited.add(rawRoot);
  return Object.values(rawRoot).some(value => containsNode(value, target, visited));
}

async function openInNewTab(iri: string): Promise<void> {
  await directService.view(iri);
}

async function init() {
  loading.value = true;
  closeHierarchy();
  if (props.query) {
    await createBuildFromQuery(props.query);
  } else createDefaultBuild();
  if (build.value?.is && build.value.is.query) {
    checkIncludeSubtypes.value = true;
    build.value = build.value.is.query;
  }
  loading.value = false;
}
function createDefaultBuild() {
  build.value = {};
}
/** Removes duplicate clauses and flattens nested booleans. Both are server calls that can take several seconds for large sets. */
async function rationaliseBooleans() {
  if (!build.value) return;
  optimising.value = true;
  try {
    const deduplicated = await EclService.removeDuplicates(cleanBuild());
    build.value = await QueryService.flattenBooleans(deduplicated);
    reattachHierarchyAnchor();
  } finally {
    optimising.value = false;
  }
}

async function optimiseDefinition(): Promise<void> {
  if (optimising.value) return;
  try {
    await rationaliseBooleans();
    toast.add({ severity: ToastSeverity.SUCCESS, summary: "Optimise definition", detail: "Definition optimised", life: 3000 });
  } catch (error) {
    console.error("Failed to optimise definition", error);
    toast.add({
      severity: ToastSeverity.ERROR,
      summary: "Optimise definition",
      detail: "Failed to optimise the definition. It has not been changed.",
      life: 5000
    });
  }
}

/**
 * The tidy-up APIs return a copy of the build, so the hierarchy anchor's Query.is node is no longer in it.
 * Point the anchor at the same concept in the copy, or drop it if tidying removed that concept.
 */
function reattachHierarchyAnchor() {
  const anchor = hierarchyAnchor.value;
  if (!anchor || !build.value || containsNode(build.value, anchor.node)) return;
  const node = findIsByIri(build.value, anchor.iri, anchor.node.entails);
  hierarchyAnchor.value = node ? { ...anchor, node } : undefined;
}

/** Adds the selected set's query definition to the build as an alternative (or), then removes duplicate clauses */
async function importSet(set: SearchResultSummary | undefined): Promise<void> {
  showImportDialog.value = false;
  if (!set?.iri || importing.value) return;
  if (set.iri === props.setIri) {
    toast.add({ severity: ToastSeverity.WARN, summary: "Import set", detail: "A set cannot be imported into itself", life: 3000 });
    return;
  }
  const name = set.name ?? set.iri;
  importing.value = true;
  try {
    const imported = await SetService.getQueryFromSet(set.iri);
    if (!imported || !hasDefinition(imported)) {
      toast.add({ severity: ToastSeverity.WARN, summary: "Import set", detail: `${name} has no definition to import`, life: 3000 });
      return;
    }
    mergeQuery(build.value, imported);
    await rationaliseBooleans();
    if (imported.notExists && !imported.or) {
      toast.add({
        severity: ToastSeverity.WARN,
        summary: "Imported an exclusion",
        detail: `${name} is defined as an exclusion, so it was added as "or not ${name}". Check the result.`,
        life: 6000
      });
    } else toast.add({ severity: ToastSeverity.SUCCESS, summary: "Import set", detail: `Imported ${name}`, life: 3000 });
  } catch (error) {
    console.error(`Failed to import set ${set.iri}`, error);
    toast.add({ severity: ToastSeverity.ERROR, summary: "Import set", detail: `Failed to import ${name}`, life: 5000 });
  } finally {
    importing.value = false;
  }
}

/** A copy of the build without unselected refinement values, to send to the server. The build itself is left alone, as it is still on screen. */
function cleanBuild(): Query {
  return removeEmptyValueNodes(cloneDeep(build.value));
}

async function createBuildFromQuery(query: Query) {
  build.value = cloneDeep(query!);
}

async function preview() {
  if (!previewECL.value && build.value) {
    const rationalised = await QueryService.optimiseECLQuery(cleanBuild());
    const eclQuery = await EclService.getECLFromQuery(rationalised, includeTerms.value);
    queryString.value = eclQuery.ecl!;
  }
  previewECL.value = !previewECL.value;
}

async function submit(): Promise<void> {
  if (build.value) {
    build.value = await QueryService.optimiseECLQuery(cleanBuild());
    emit("eclSubmitted", build.value);
  }
}

async function compareMembers(): Promise<void> {
  if (!props.setIri || !hasDefinition(build.value)) return;
  showComparison.value = true;
}

/** Adds a saved member to the definition being edited, then refreshes the comparison against the updated definition */
async function onAddMember(member: ComparedMember): Promise<void> {
  addMemberToDefinition(member, build.value);
  await compareMembers();
}

function closeBuilderDialog(): void {
  emit("closeDialog");
}

async function generateQueryString() {
  if (!isObjectHasKeys(childLoadingState.value) || Object.values(childLoadingState.value).every(item => item === true)) {
    try {
      const buildClone = cloneDeep(build.value);
      stripIds(buildClone);
      stripValidation(buildClone);
      queryString.value = "";
      if (build.value && Object.keys(build.value).length > 0) {
        const eclQuery = await EclService.getECLFromQuery(removeEmptyValueNodes(buildClone), includeTerms.value);
        queryString.value = eclQuery.ecl!;
        eclStringError.value = { error: false, message: "" };
      }
    } catch (err: any) {
      eclStringError.value = { error: true, message: err.message };
    }
  }
}

async function validateBuild() {
  const verificationDialog = showVerificationDialog(dynamicDialog);
  const eclQuery = await EclService.validateModelFromQuery(cleanBuild());
  if (eclQuery.status && !eclQuery.status.valid) {
    verificationDialog.close();
    await displayValidationMessage(true, eclQuery.status.message);
  } else {
    build.value = eclQuery.query!;
    verificationDialog.close();
    await displayValidationMessage(!eclQuery.status!.valid);
  }
}

async function displayValidationMessage(invalid: boolean | undefined, message?: string) {
  if (!invalid) {
    await dialogStore.open(AlertDialog, {
      props: { modal: true, style: { width: "30vw" }, closable: false },
      data: {
        icon: "fa-regular fa-circle-check",
        title: "Success",
        text: "All entities are valid.",
        confirmButtonText: "Close"
      }
    });
  } else {
    await dialogStore.open(AlertDialog, {
      props: { modal: true, style: { width: "30vw" }, closable: false },
      data: {
        icon: "fa-regular fa-circle-exclamation",
        title: "Warning",
        text: message ? message : "Invalid values found. Please review your entries.",
        confirmButtonText: "Close"
      }
    });
  }
}

function stripIds(idBuild: any) {
  if (idBuild) {
    delete idBuild.id;
    if (idBuild.items?.length) {
      for (const item of idBuild.items.entries()) {
        stripIds(item);
      }
    } else if (idBuild.type === "ExpressionConstraint") {
      if (idBuild.conceptBool) {
        stripIds(idBuild.conceptBool);
      }
      if (idBuild.refinementItems) {
        for (const item of idBuild.refinementItems.entries()) {
          stripIds(item);
        }
      }
    }
  }
}

function stripValidation(build: any) {
  delete build.validation;
  if (build.items?.length) {
    for (const item of build.items) {
      stripValidation(item);
    }
  } else if (build.refinementItems?.length) {
    for (const item of build.refinementItems) {
      stripValidation(item);
    }
  }
}
</script>

<style scoped>
#ecl-builder-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
}

#builder-string-container {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-flow: column nowrap;
  gap: 1rem;
}

#query-builder-container {
  width: 100%;
  display: flex;
  flex-direction: row;
  gap: 1rem;
  flex: 1 1 auto;
  min-height: 0;
}

.builder-editor {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.optimising-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-flow: column nowrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1rem;
  text-align: center;
  background: color-mix(in srgb, var(--p-content-background) 80%, transparent);
  cursor: wait;
}

.optimising-overlay small {
  color: var(--p-text-muted-color);
}

.hierarchy-panel {
  display: flex;
  flex-flow: column nowrap;
  flex: 0 0 30%;
  min-width: 0;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  overflow: hidden;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: var(--p-content-hover-background);
}

.panel-heading {
  display: flex;
  flex-flow: column nowrap;
  min-width: 0;
}

.panel-title {
  font-weight: 600;
}

.panel-subtitle {
  color: var(--p-text-muted-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hierarchy-content {
  flex: 1 1 auto;
  overflow: auto;
  min-height: 0;
}

#build-string-container {
  width: 100%;
  flex: 0 1 auto;
  display: flex;
  flex-flow: column nowrap;
}

.output-string {
  background-color: var(--p-content-background);
  border: 1px solid var(--p-textarea-border-color);
  border-radius: var(--p-textarea-border-radius);
  padding: 1rem;
  margin: 0;
  height: 100%;
  flex-grow: 100;
  overflow-y: auto;
  tab-size: 4;
}

.string-copy-container {
  display: flex;
  flex-flow: row nowrap;
  align-items: center;
}

.ecl-builder-dialog-header {
  display: flex;
  flex-flow: row;
  align-items: baseline;
  justify-content: space-between;
  font-size: larger;
}
</style>
