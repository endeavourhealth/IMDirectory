# Quick Clause Creator – Design Specification

Status: Draft · Requirements: [`QuickClauseCreator.md`](QuickClauseCreator.md) · Back end: IMAPI
`specs/ClauseIndexSpecification.md` (`GET /api/clause/public/search`)

## 1. Summary

When a user adds a new match clause to a query, the clause editor opens on a **Quick entry** tab instead of the
type/property tree. The user types free text (e.g. "blood press"), picks one or more ranked candidates (properties,
concept sets or concepts) into a *selected list*, and presses **Use selection**. The selection is turned into an IMQ
clause, written into the draft match, and the editor switches to the existing **Advanced** tab (`WhereEditor`) with the
type, path, property and values already filled in. If nothing suitable is found the user can switch to Advanced at any
time.

## 2. Current flow (as built)

```
BooleanMatchEditor            creates { uuid, draft: true } and, because draft, opens the editor at once
  └─ MatchEditor (Dialog)     clones the match, owns Save / Cancel, validates via QueryService.validateMatch
       └─ MatchContentEditor  name, include/exclude toggle, two WhereEditor panels (main + then)
            └─ WhereEditor    type tree (left) + BooleanWhereEditor (right)
```

- A new clause has `match.draft === true` and no `typeOf`/`where`. `WhereEditor.init()` then shows the related types
  of the base type (`DataModelService.getRelatedTypes`).
- Cancelling a draft deletes the clause (`BooleanMatchEditor.cancelEditMatch`).
- `MatchEditor.saveChanges()` clears `draft` only after a successful validation.

The Quick Clause Creator is inserted at the `MatchContentEditor` level. `MatchEditor` and `BooleanMatchEditor` do not
change, so Save/Cancel/validation/delete-on-cancel behave as they do today.

## 3. User experience

### 3.1 Entry and tabs (R1, R2, TR2)

`MatchContentEditor` gets a PrimeVue `Tabs` header with two tabs:

| Tab             | Shown when                                                                      | Content                                                                 |
|-----------------|---------------------------------------------------------------------------------|-------------------------------------------------------------------------|
| **Quick entry** | `match.draft === true` **and** the match has no `where`, `typeOf` or `path` yet | `QuickClauseCreator`                                                    |
| **Advanced**    | always                                                                          | the current name / include toggle / two `WhereEditor` panels, unchanged |

- The initial tab is Quick entry when it is shown, otherwise Advanced.
- Once a selection has been applied (§6) the match has a `where`, so the Quick entry tab is hidden and the user cannot
  overwrite their clause by accident. To start again they delete the where (existing `deleteWhere`), which restores the
  Quick entry tab.
- The Quick entry panel also has a text link *"Can't find it? Use the advanced editor"* under the results, which
  switches to Advanced (R2).
- Name and include/exclude stay on the Advanced tab only; the Quick entry tab is just about picking the focus.

### 3.2 Layout

```
┌ Quick entry │ Advanced ─────────────────────────────────────────────────────────────────────┐
│ [ 🔍 Type at least 2 characters, e.g. "blood pressure", "age", "asthma"            ] (spin) │
│ Showing results for "blood pressure" (you typed "blod presure")                            │
├──────────────────────────────────────────────────────┬──────────────────────────────────────┤
│ PROPERTIES                                           │ SELECTED (Sets · Observation)    [×] │
│   ○ Age                      Patient › age            │   Systolic blood pressure  1,204  [−] │
│ SETS                                                 │   Diastolic blood pressure   988  [−] │
│   ☑ Systolic blood pressure  Observation › concept   │                                      │
│        1,204 members                         [⌖][↗]  │──────────────────────────────────────│
│   ☐ Diastolic blood pressure Observation › concept   │ HIERARCHY  (Systolic arterial…)  [×] │
│        988 members · via "Systolic arterial pressure"│   SecondaryTree                      │
│ CONCEPTS                                             │                                      │
│ ▸ ☐ Systolic arterial pressure Observation › concept │                                      │
│        271649006                             [⌖][↗]  │                                      │
│     (expanded) Member of:                            │                                      │
│        ☐ Systolic blood pressure   1,204 members     │                                      │
│        ☐ BP readings (QOF)           310 members     │                                      │
│   Show more concepts…                                │                                      │
│ Can't find it? Use the advanced editor →             │                                      │
├──────────────────────────────────────────────────────┴──────────────────────────────────────┤
│                                                  [Clear]  [Use selection (2) →]             │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

A `Splitter` with two panels (results ≈ 60 %, side panel ≈ 40 %). The side panel shows the **Selected** list and,
below it when opened, the **Hierarchy** panel (TR9). The Quick entry footer buttons are part of the tab content and
are separate from the `MatchEditor` dialog's Save/Cancel.

### 3.3 Search box (R3, TR3)

- `InputText` with a search icon and spinner, autofocused when the tab opens.
- Searches when the trimmed text has **≥ 2 characters**, after a **600 ms** debounce (`lodash-es/debounce`, the same
  value as `AutocompleteSearchBar`). Each new search aborts the previous one with an `AbortController`. Results from
  an older request are ignored (sequence counter, as in `AutocompleteSearchBar.latestSearch`).
- `Enter` searches at once; `Esc` clears the text; `↓` moves focus into the results.
- If the response has `corrected`, show *Showing results for "<corrected>" (you typed "<term>")*.

### 3.4 Result rows (R4–R6, TR5–TR7)

Results are shown in the order the API gives them: **Properties, Sets, Concepts** (the API already ranks within each
group by relevance and weighting). Each group has a header with its kind and count and a *Show more* link that fetches
the next page for that kind only (`kinds=<KIND>&pageNumber=n+1`) and appends it.

| Element        | Property                                       | Set                                                                               | Concept                                  |
|----------------|------------------------------------------------|-----------------------------------------------------------------------------------|------------------------------------------|
| Select control | checkbox                                       | checkbox                                                                          | checkbox                                 |
| Label          | `label`                                        | `label`                                                                           | `label`                                  |
| Context        | `recordType › property` (e.g. *Patient › age*) | `recordType › property`                                                           | `recordType › property`                  |
| Secondary line | –                                              | `memberCount` members, plus *via "<viaConcept>"* if expanded from a concept (TR5) | concept code                             |
| Expand toggle  | –                                              | –                                                                                 | ▸ lists the sets it is a member of (TR6) |
| Actions        | `IMViewerLink`                                 | `IMViewerLink`, hierarchy ⌖                                                       | `IMViewerLink`, hierarchy ⌖              |

- The label is rendered with `IMViewerLink` (TR7): click shows the entity in the viewer, Ctrl/⌘-click opens it in a new
  tab (`useDirectService().view`, as `MembersComparison.openInNewTab`).
- A suggestion that the selection rules (§5) would reject is shown disabled with a tooltip giving the reason, e.g. *"
  Selected items are Sets. Clear the list to choose a Property."*
- Empty state: *No matches for "<term>".* plus the advanced editor link.
- Error state: a PrimeVue `Message` (severity error) above the results; the advanced link stays available.

### 3.5 Concept expansion (R5, TR6)

Expanding a concept lists the sets it is a member of, each as a selectable Set row bound to the same record type and
property. The list comes from the SET suggestions in the response whose `viaConceptIri` equals the concept's id (see
§7.2), so no extra request is needed. Expanded sets also stay in the Sets group, marked *via "…"*, so they can be
found without expanding. Selecting a set from either place selects the same item.

### 3.6 Hierarchy panel (TR9)

The ⌖ button on a set or concept opens the Hierarchy panel in the side column, using `SecondaryTree`
(`entityIri` = the row's id) in the same way as `MembersComparison`: clicking a tree node moves the tree to that node,
Ctrl/⌘-click opens it in a new tab. A **Search for this** button in the panel header puts the focused node's name in
the search box and searches, so the user can move from a concept to its parent or children. The panel closes with [×].

### 3.7 Selected list (TR10, TR11)

- Header: *Selected (<kind> · <record type>)* and a clear [×] button.
- One row per item: label, member count for sets, and a remove [−] button.
- Selecting or deselecting a result checkbox adds or removes it here. The list keeps its items when the search text
  changes, so the user can collect results from several searches.
- **Use selection (n)** is enabled when the list has ≥ 1 item. **Clear** empties the list.

## 4. Component design

### 4.1 New and changed files

| File                                                 | Kind    | Purpose                                                                          |
|------------------------------------------------------|---------|----------------------------------------------------------------------------------|
| `src/components/imquery/QuickClauseCreator.vue`      | new     | Tab body: search box, splitter, footer, applies the selection                    |
| `src/components/imquery/QuickClauseResults.vue`      | new     | Grouped results, show more, concept expansion                                    |
| `src/components/imquery/QuickClauseSelectedList.vue` | new     | Selected list                                                                    |
| `src/composables/useClauseSearch.ts`                 | new     | Debounced, abortable search and per-kind paging                                  |
| `src/helpers/QuickClauseBuilder.ts`                  | new     | Selection rules (§5) and merging suggestions into one `Query` (§6)               |
| `src/services/ClauseService.ts`                      | new     | `search()` against `api/clause/public/search`; exported from `services/index.ts` |
| `src/models/ClauseSearch.ts`                         | new     | Zod schemas and types (§7.1); exported from `models/index.ts`                    |
| `src/components/imquery/MatchContentEditor.vue`      | changed | Adds the tabs and handles `apply`                                                |
| `src/mocks/handlers.ts`                              | changed | MSW handler for the clause search                                                |

### 4.2 `QuickClauseCreator.vue`

```ts
interface Props {
  baseType: Node;         // passed through from MatchContentEditor; becomes the API baseType
}

const match = defineModel<Query>("match", { required: true });
const emit = defineEmits<{
  applied: [];            // match has been populated: switch to Advanced
  advanced: [];           // user chose the advanced editor without applying
}>();
```

Local state: `searchText`, `selected: ClauseSuggestion[]`, `hierarchyIri?: string`, `expandedConcepts: Set<string>`.

### 4.3 `QuickClauseResults.vue`

```ts
interface Props {
  groups: ClauseGroup[];
  selected: ClauseSuggestion[];
  loading: boolean;
  hasMore: Record<ClauseKind, boolean>;
}

emit: toggle(s
:
ClauseSuggestion
),
showMore(kind
:
ClauseKind
),
showHierarchy(iri
:
string
)
```

Uses PrimeVue `Checkbox`, `Button`, `Tag` and `IMViewerLink`. Rows are keyed by `suggestionKey(s)` (§5).

### 4.4 `QuickClauseSelectedList.vue`

```ts
interface Props {
  items: ClauseSuggestion[]
}

emit: remove(s
:
ClauseSuggestion
),
clear()
```

### 4.5 `useClauseSearch`

```ts
export function useClauseSearch(baseType: Ref<string | undefined>) {
  const term = ref("");
  const response = ref<ClauseSearchResponse>();
  const loading = ref(false);
  const error = ref<string>();
  const hasMore = ref<Record<ClauseKind, boolean>>({ PROPERTY: false, SET: false, CONCEPT: false });

  function search(): void;                         // debounced 600 ms; no-op below 2 characters
  function searchNow(): Promise<void>;

  function showMore(kind: ClauseKind): Promise<void>;  // next page of one kind, appended without duplicates
  // aborts any request in flight on onBeforeUnmount
  return { term, response, loading, error, hasMore, search, searchNow, showMore };
}
```

`hasMore[kind]` is true when the last page for that kind came back full (`items.length === pageSize`). Page size is 10.

### 4.6 `ClauseService`

```ts
const API_URL = Env.API + "api/clause/public";
const ClauseService = {
  async search(req: {
    term: string; baseType?: string; kinds?: ClauseKind[]; pageNumber?: number; pageSize?: number;
    minResults?: number
  }, controller?: AbortController): Promise<ClauseSearchResponse> {
    const result = await api.get(API_URL + "/search", { params: req, signal: controller?.signal });
    if (controller?.signal.aborted) return result as never;
    return parseApiResponse(result, ClauseSearchResponseSchema);
  }
};
```

`kinds` must be sent as repeated parameters (`kinds=SET&kinds=CONCEPT`) to bind to Spring's `List<ClauseKind>`. Set
`paramsSerializer: { indexes: null }` on the request.

### 4.7 `MatchContentEditor` changes

```ts
const quickEntryAvailable = computed(() => match.value.draft && !match.value.where && !match.value.typeOf && !match.value.path);
const activeTab = ref(quickEntryAvailable.value ? "quick" : "advanced");
```

```html

<Tabs v-model:value="activeTab">
  <TabList>
    <Tab v-if="quickEntryAvailable" value="quick">Quick entry</Tab>
    <Tab value="advanced">Advanced</Tab>
  </TabList>
  <TabPanels>
    <TabPanel v-if="quickEntryAvailable" value="quick">
      <QuickClauseCreator v-model:match="match" :baseType="baseType"
                          @applied="onQuickApplied" @advanced="activeTab = 'advanced'" />
    </TabPanel>
    <TabPanel value="advanced"> …existing content…</TabPanel>
  </TabPanels>
</Tabs>
```

The existing `activeTab` ref (values `main`/`test`, used by the `addTest`/`editTest` handlers) is renamed
`whereSection` so it does not clash.

`WhereEditor` builds its tree only in `onMounted`. So that it builds from the new `typeOf`, the Advanced panel is
mounted after the switch: either `TabPanel` content stays lazy (PrimeVue's default renders only the active panel) or
`WhereEditor` is given `:key="match.uuid + '-' + appliedCount"`. The key is the safer choice and is part of this design.

```ts
async function onQuickApplied() {
  appliedCount.value++;
  activeTab.value = "advanced";
  await onUpdate();               // existing: getQueryDisplayFromQuery + emit("updateMatch") → MatchEditor.edited = true
}
```

`match.draft` stays `true`; the user still confirms with the dialog's **Save** (TR12), which validates and clears it as
it does today.

## 5. Selection rules (TR8, TR11)

Each suggestion is identified by `suggestionKey = kind + "|" + id + "|" + path`, because one entity can appear once per
path. The **record path** of a suggestion is its path without the last step (the property), e.g.
`im#observation` for `im#observation im#concept`, and `""` for a property directly on the base type (`im#age`). Its
**record type** is `recordType` from the API (§7.2).

`QuickClauseBuilder.canAdd(selected, candidate): { ok: boolean; reason?: string }`:

| Rule                                | Check                                                       | Reason shown                                                                     |
|-------------------------------------|-------------------------------------------------------------|----------------------------------------------------------------------------------|
| One kind only (TR11)                | `candidate.kind === selected[0].kind`                       | *Selected items are {kind}s. Clear the list to choose a {kind}.*                 |
| Same record (TR8)                   | `recordPath(candidate) === recordPath(selected[0])`         | *Selected items are on {recordType}. All items must be on the same record type.* |
| Same property for sets and concepts | `candidate.property.iri === selected[0].property.iri`       | *Selected items constrain {property}. Choose items on the same property.*        |
| No duplicate property               | for PROPERTY, `candidate.property.iri` not already selected | *Already selected.*                                                              |

Comparing the record path, not only the record type, matters: *Patient › observation* and *Patient › observation ›
relatedObservation* are both Observation but are different records in the clause.

## 6. Building the clause (R7, TR12)

The API returns a ready-made `clause` with every suggestion (`ClauseFactory.toClause`): `typeOf` = base type, a nested
`path` ending in a variable (e.g. `Observation`), and a `where` that refers to it through `nodeRef`. The UI does not
build
paths itself; it merges the selected clauses.

`QuickClauseBuilder.merge(selected: ClauseSuggestion[]): Query`

1. Start from `cloneDeep(selected[0].clause)`. `typeOf` and `path` are shared by every item because of §5.
2. **Sets / concepts**: one `where` on the shared property whose `is` is the list of every item's `clause.where.is[0]`.
   A list of values in `is` is an OR, so "Systolic BP set **or** Diastolic BP set". Entailment is kept from the API:
   `^` (memberOf) for sets, `<<` (descendantsOrSelfOf) for concepts.
3. **Properties**: when there is one, use `where` as is. When there are several, use
   `where = { and: [w1, w2, …] }`, each `wi` keeping its own `nodeRef`. The user then gives each one a value or range in
   the Advanced tab.
4. Return the result.

`QuickClauseCreator.apply()` then:

1. Copies `typeOf`, `path` and `where` from the merged query into `match` (keeping `uuid`, `name`, `notExists`, `as`
   and `draft`).
2. Calls `setMandatoryWheres(match)` (from `helpers/buildQuery`), so the defining property of the record type is added
   in the same way as when a node is picked in the tree.
3. If `match.name` is empty, sets it to the joined labels (e.g. *Systolic blood pressure or Diastolic blood pressure*;
   for properties, *Age and Sex*), at most 80 characters.
4. Emits `applied`.

Example, two sets selected from "blood press":

```json
{
  "uuid": "…",
  "draft": true,
  "name": "Systolic blood pressure or Diastolic blood pressure",
  "typeOf": {
    "iri": "http://endhealth.info/im#Patient",
    "name": "Patient"
  },
  "path": [
    {
      "iri": "http://endhealth.info/im#observation",
      "name": "observation",
      "as": "Observation"
    }
  ],
  "where": {
    "iri": "http://endhealth.info/im#concept",
    "name": "concept",
    "nodeRef": "Observation",
    "is": [
      {
        "iri": "http://endhealth.info/im#VSET_SystolicBP",
        "name": "Systolic blood pressure",
        "entails": "^"
      },
      {
        "iri": "http://endhealth.info/im#VSET_DiastolicBP",
        "name": "Diastolic blood pressure",
        "entails": "^"
      }
    ]
  }
}
```

This is equivalent to the `typeOf: Observation` form in the requirements' worked example, written from the query's base
type. It is the form the `WhereEditor` itself produces (`addFilter` → `setPathGetNodeRef`), so the Advanced tab shows it
without conversion.

## 7. Data contracts

### 7.1 Front-end models (`src/models/ClauseSearch.ts`)

```ts
export const ClauseKindSchema = z.enum(["PROPERTY", "SET", "CONCEPT"]);
export const ClauseSuggestionSchema = z.object({
  id: z.string(),
  kind: ClauseKindSchema,
  label: z.string().optional(),
  type: TTIriRefSchema.optional(),         // base type, e.g. Patient
  recordType: TTIriRefSchema.optional(),   // §7.2
  path: z.string(),
  property: TTIriRefSchema,
  value: TTIriRefSchema.optional(),
  code: z.string().optional(),             // §7.2
  memberCount: z.number().optional(),      // §7.2
  viaConcept: z.string().optional(),
  viaConceptIri: z.string().optional(),    // §7.2
  score: z.number().optional(),
  stage: z.enum(["autocomplete", "fuzzy", "expansion"]).optional(),
  clause: QuerySchema
});
export const ClauseGroupSchema = z.object({ kind: ClauseKindSchema, items: z.array(ClauseSuggestionSchema) });
export const ClauseSearchResponseSchema = z.object({
  term: z.string().optional(),
  corrected: z.string().nullish(),
  groups: z.array(ClauseGroupSchema)
});
```

The schemas are not strict (`z.object`), so new API fields do not break parsing. When IMAPI's `generateTypeScript`
output for these classes is published in `@endeavour/vue-library`, these local schemas are replaced by it.

### 7.2 Required IMAPI changes

`ClauseSuggestion` today has no member count, no record type and no link from an expanded set to its concept IRI. The UI
needs the following additions. All are optional fields, so the change is backward compatible.

| Field                    | Source in `ClauseSearchService.suggestion()`                            | Needed for                                           |
|--------------------------|-------------------------------------------------------------------------|------------------------------------------------------|
| `memberCount: Int?`      | `document.memberCount` (sets)                                           | TR5                                                  |
| `recordType: TTIriRef?`  | `document.type`, otherwise the local name of the last path step's range | context line, TR8 messages                           |
| `viaConceptIri: String?` | the concept's id, kept next to `viaConcept` in `Staged`                 | concept expansion (§3.5), without matching on labels |
| `code: String?`          | the concept's code (from the index, or the local name of the IRI)       | concept secondary line                               |

Also:

- The expansion currently adds each set once, against the first concept that led to it (`putIfAbsent`). For §3.5 a set
  should be listed under every concept hit it belongs to. Either keep a list (`viaConceptIris`) or have the UI also use
  the concept's `memberOf` list. **Recommended:** add `memberOf: List<TTIriRef>` to CONCEPT suggestions and use it to
  look up the SET items. This gives the full list.
- Set `memberCount` in the `_source` list of the autocomplete query (it is already listed) and the fuzzy query (it is
  not).

## 8. Behaviour details

| Case                                | Behaviour                                                                                                                     |
|-------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|
| Text < 2 characters                 | No request. Results cleared. Hint text shown.                                                                                 |
| Request in flight and user types    | Previous request aborted. Spinner stays on.                                                                                   |
| API error / index missing           | NFR-3 returns empty groups: shown as no results. A thrown error shows the error `Message`. The advanced link is always shown. |
| Base type                           | `baseType.iri` from `MatchContentEditor` props; if absent the API default (`im:Patient`) is used.                             |
| Selected items no longer in results | Kept in the list; the list stores the full suggestion.                                                                        |
| Dialog Cancel while on Quick entry  | Same as today: `MatchEditor` emits cancel and the draft clause is deleted.                                                    |
| Dataset / then clauses              | Quick entry only appears for a new draft match. `then` and `when` editing is unchanged.                                       |

## 9. Accessibility and keyboard

- Results are a list with `role="listbox"` and `aria-multiselectable="true"`, with groups as `role="group"` labelled by
  their headers. `↑`/`↓` move between rows, `Space` toggles the selection, `→`/`←` expand or collapse a concept, and
  `Ctrl+Enter` runs Use selection.
- Disabled rows have `aria-disabled="true"` and their reason as `aria-describedby`.
- The member count and *via* text are plain text, not only colour.

## 10. Testing

**Unit (Vitest, `tests/unit/`)**

- `QuickClauseBuilder.canAdd`: kind mix, different record path, different property, duplicate property.
- `QuickClauseBuilder.merge`: one set; two sets → one `where` with two `is`; concept keeps `<<`; two properties →
  `where.and`; `path`/`nodeRef` kept.
- `useClauseSearch`: no request under 2 characters; debounce; an aborted older response is ignored; `showMore` adds the
  next page without duplicates.
- `QuickClauseCreator`: selecting and removing, disabled reasons, `apply` sets `typeOf`/`path`/`where`, keeps `uuid`
  and `draft`, fills an empty name and emits `applied`.
- `MatchContentEditor`: Quick entry tab shown only for a new draft; hidden after apply; `WhereEditor` remounted.

**MSW** – a handler for `GET */api/clause/public/search` returning the two worked examples from the requirements (and an
empty result for any other term), for `pnpm dev:mocked` and component tests.

**E2E (Gauge/Playwright)** – new spec *Quick clause entry*:

1. Add a clause, type "blood press", select two sets, Use selection → Advanced tab shows *Observation › concept* with
   both
   sets; Save → the clause is shown in the query.
2. Type "age", select the Age property → Advanced tab shows Patient › age ready for a value.
3. Select a set, then try a concept → the concept is disabled with its reason.
4. "Use the advanced editor" link → the type tree is shown as today.

## 11. Requirements traceability

| Req                                             | Where met                     |
|-------------------------------------------------|-------------------------------|
| R1 Quick entry with a route to advanced (tab)   | §3.1, §4.7                    |
| R2 Move to advanced when nothing is found       | §3.1 link, §3.4 empty state   |
| R3 ≥ 2 characters, ranked                       | §3.3; ranking from the API    |
| R4 Match on labels and synonyms                 | API (clause index)            |
| R5 Concept → sets it is a member of             | §3.4, §3.5, §7.2              |
| R6 Grouped Properties, Sets, Concepts, weighted | §3.4; order from the API      |
| R7 Valid IMQ, memberOf / descendantsOrSelfOf    | §6                            |
| R8 Fuzzy fallback with no duplicates            | API (`minResults`, default 5) |
| TR1 New imquery component                       | §4.1                          |
| TR2 Only for a draft clause                     | §3.1, §4.7                    |
| TR3 Text box, autocomplete, debounce            | §3.3, §4.5                    |
| TR4 IMAPI clause API                            | §4.6                          |
| TR5 Member count for sets                       | §3.4, §7.2                    |
| TR6 Expand concept to its sets                  | §3.5                          |
| TR7 IMViewerLink, open in another tab           | §3.4                          |
| TR8 Same data model type                        | §5                            |
| TR9 Hierarchy view                              | §3.6                          |
| TR10 Selected list, add and remove              | §3.7                          |
| TR11 One kind per list                          | §5                            |
| TR12 Save and continue in WhereEditor           | §4.7, §6                      |

## 12. Open questions

1. **Mixed kinds.** TR11 allows only one kind per list. A common need is *"systolic BP set **and** its value"*
   (a set plus a value property on the same Observation). The design leaves this to the Advanced tab after applying the
   set. Should a later version allow one set/concept plus properties on the same record?
   Answer : In a later iteration there will be an association between concepts that normally have values and their value
2. **Sets on different properties of one record** (e.g. Observation `concept` and Observation `unit`) are rejected by
   the "same property" rule. Should they be allowed as an AND of two `where`s?
   Answer: They are the same data model type see TR8
3. **Re-entry.** After applying, Quick entry is hidden until the where is deleted. Should it instead stay available
   and *add* to the existing where?
   Answer: No
4. **Base type.** The index paths are from Patient (the API default). For queries whose base type is not Patient, is
   `baseType` respected by the index, or should Quick entry be hidden?
   Answer: ClauseDocument now contains baseType as an array of potential base types used in the filter in OS
