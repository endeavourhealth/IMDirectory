# Hierarchy from ECL Editor – Design Specification

Status: Implemented (uncommitted on `DS-Set-Editor`) · Requirements: [
`HierarchyFromEclEditor.md`](HierarchyFromEclEditor.md) ·
Related: [`MemberComparison.md`](MemberComparison.md), [`QueryIsInManager.md`](QueryIsInManager.md)

## 1. Summary

In the ECL builder, clicking a concept in an expression constraint clause no longer opens the concept in a new tab.
Instead a **Hierarchy** panel opens to the right of the editor showing where the concept sits in the hierarchy (the
same `SecondaryTree` navigator used by the Members Comparison page). The user can walk up and down the hierarchy and
press **Add** on any concept, child or parent, to add it to the clicked concept's clause as a sibling in the
`is.in` list. Hovering still shows the concept summary, and ctrl/cmd-click still opens the full details in a new tab.

## 2. Requirements traceability

| Req | Requirement                                                    | Where it is met                                                                                                         |
|-----|----------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| R1  | Clicking a concept link shows its hierarchy position           | `IMViewerLink action="emit"` → `ECLExpressionConstraint.showHierarchy` → `ECLBuilder` hierarchy panel (§4, §5)          |
| R2  | Hover still shows the concept details                          | `IMViewerLink` → new `EntityOverlaySummary` (§6.3)                                                                      |
| R3  | Ctrl/cmd-click shows full details as the single click did      | `IMViewerLink.click` checks `ctrlKey`/`metaKey` first; tree rows emit `rowControlClicked` → `directService.view` (§6.2) |
| R4  | Add a concept from the hierarchy as a sibling in the `in` list | `SecondaryTree` **Add** buttons → `ECLBuilder.addFromHierarchy` → `anchor.addSibling` → `addSiblingToIs` (§7)           |
| R5  | Add a parent while navigating parents                          | New **Add** buttons next to the current parent and alternate parents in `SecondaryTree` (§6.1)                          |
| TR1 | `is.iri` only → create `in` with original then new concept     | `addSiblingToIs` delegates to `addConceptToIs` (§7.1)                                                                   |
| TR2 | `is.in` exists → insert new concept immediately before clicked | `addSiblingToIs` splices before the anchor's index (§7.1)                                                               |

## 3. Component structure

```
EclSearch / SetDefinitionBuilder
  └─ ECLBuilder                          owns the hierarchy panel state; provides injectionKeys.eclHierarchy
       ├─ .builder-editor
       │    └─ ECLExpressionConstraint   (recursive) injects eclHierarchy; renders concept links / show-hierarchy button
       │         ├─ IMViewerLink         action="emit" when eclHierarchy is provided, otherwise "view"
       │         │    └─ EntityOverlaySummary   hover summary (new)
       │         └─ ConceptSelector      single-concept autocomplete (unchanged)
       └─ .hierarchy-panel (v-if hierarchyIri)
            └─ SecondaryTree             showSelect when an anchor exists; emits onSelect / rowClicked / rowControlClicked
```

`ECLBuilder` is the only parent of `ECLExpressionConstraint`, so the hierarchy is available in both places the builder
is used (ECL search and the set definition editor). Because the link falls back to `action="view"` when nothing is
injected, any future host that does not provide `eclHierarchy` keeps the old open-in-new-tab behaviour.

## 4. User experience

### 4.1 Layout

```
┌ #query-builder-container (flex row, .with-hierarchy when open) ─────────────────────────────────────┐
│ .builder-editor (flex 1, scrolls)                         │ .hierarchy-panel (30%)                  │
│                                                           │ Hierarchy                          [×]  │
│  << [ Asthma ▾ ] in                                       │ Add concepts to the list before Asthma  │
│     ▌Asthma▐        [−]     ← highlighted anchor          │ ─────────────────────────────────────── │
│      Wheeze         [−]                                   │ ^ Disorder of lower respiratory… [Add]  │
│     [+ add concept]                                       │ ^ Disorder of bronchus           [Add]  │
│                                                           │ ^ Clinical finding               [Add]  │
│  << [ Diabetes mellitus           ] [⌘ sitemap]           │ ▾ Asthma                         [Add]  │
│                                                           │    ▸ Allergic asthma             [Add]  │
│  ☐ Include un-inferred subtypes…                          │    ▸ Exercise-induced asthma     [Add]  │
└───────────────────────────────────────────────────────────┴─────────────────────────────────────────┘
```

- The panel only exists while `hierarchyIri` is set; the editor takes the full width otherwise.
- Header: title **Hierarchy**, a subtitle *"Add concepts to the list before {anchor name}"* (shown only while there is
  an anchor), and a close button (`fa-xmark`, `data-testid="close-hierarchy-button"`).
- The body scrolls independently of the editor (`.hierarchy-content`, `overflow: auto`).

### 4.2 Opening the hierarchy

| Clause shape                                 | Trigger                                                                                                          |
|----------------------------------------------|------------------------------------------------------------------------------------------------------------------|
| List mode (`is.in` has entries)              | Click the concept's `IMViewerLink` in `.is-list-entries`                                                         |
| Single concept (`is.iri`, `ConceptSelector`) | Click the **Show in hierarchy** button (`fa-sitemap`, `data-testid="show-hierarchy-button"`) beside the selector |

The single-concept case uses a button because the concept is shown in an editable autocomplete rather than as a link.
The button only appears when `eclHierarchy` is provided and `is.iri` is set.

The concept the hierarchy was opened from is the **anchor**. It is highlighted in the editor (`.hierarchy-selected`, a
15% primary-colour background) so the user can see which clause and position additions will go
to. Clicking a different concept replaces the anchor and re-roots the tree.

### 4.3 Inside the panel

| Action                                      | Result                                                                                         |
|---------------------------------------------|------------------------------------------------------------------------------------------------|
| Click a tree row                            | `rowClicked` → `navigateHierarchy`: re-roots the tree on that concept. **The anchor is kept.** |
| Ctrl/cmd-click a tree row                   | `rowControlClicked` → `directService.view(iri)`: opens the full details (R3)                   |
| Click a parent / alternate parent (`^`)     | Existing `expandParents`: walks up the hierarchy                                               |
| **Add** on a tree row, parent or alt parent | `onSelect(TreeNode)` → `addFromHierarchy` (§7)                                                 |
| Hover any row or parent                     | Existing `SecondaryTree` overlay summary                                                       |
| Close (×)                                   | `closeHierarchy`: clears both `hierarchyIri` and the anchor                                    |

**Add** buttons are shown only while an anchor exists (`:showSelect="!!hierarchyAnchor"`).

### 4.4 Closing / resetting

The panel closes when the user presses ×, and also on `ECLBuilder.init()` (when the builder loads or reloads a query),
so a stale anchor from a previous definition can never receive additions.

## 5. State and the `eclHierarchy` injection

`src/injectionKeys/injectionKeys.ts`:

```ts
/*
export interface EclHierarchyAnchor {
  node: Node;                 // the clause's Query.is node holding the concept
  iri: string;                // the clicked concept
  name?: string;
  addSibling: (concept: { iri: string; name?: string }) => void;
}

const eclHierarchy: InjectionKey<{
  isAnchor: (node: Node, iri: string) => boolean;
  showHierarchy: (anchor: EclHierarchyAnchor) => void;
}>;

 */
```

`ECLBuilder` state:

| Ref               | Type                                          | Meaning                                                                             |
|-------------------|-----------------------------------------------|-------------------------------------------------------------------------------------|
| `hierarchyIri`    | `Ref<string \| undefined>`                    | Concept currently at the centre of the tree (changes as user navigates)             |
| `hierarchyAnchor` | `ShallowRef<EclHierarchyAnchor \| undefined>` | Editor concept additions are made relative to (fixed until another link is clicked) |

Design decisions:

- **Navigation and anchor are separate.** Browsing the tree moves `hierarchyIri` but not the anchor, so a user can
  wander
  to a cousin concept and still add it next to the concept they started from.
- **The child owns the mutation.** `ECLBuilder` does not know where in the (nested, recursive) build the clause lives.
  Each `ECLExpressionConstraint` passes a closure, `addSibling`, which calls `addSiblingToIs` on its own `match.is` and
  then `maintainFocusConcepts()` so the focus concepts used by refinement property searches stay in step.
- **Identity, not iri, identifies the anchor.** The same concept can appear in several clauses, so `isAnchor` compares
  both the iri and the raw `Node` object (`toRaw(anchor.node) === toRaw(node)`). `hierarchyAnchor` is a `shallowRef` so
  the
  node is not wrapped in a second proxy.

## 6. Shared component changes

### 6.1 `SecondaryTree.vue`

- `onSelect` payload changed from `string` to `TreeNode` so callers get the label as well as the iri (`key` = iri,
  `label` = name).
- New **Add** buttons beside the current parent (`data-testid="add-parent-button"`) and each alternate parent
  (`data-testid="add-alt-parent-button"`), shown when `showSelect` is true. `selectParent` emits them in the
  same `TreeNode` shape as a tree row, so callers handle all three identically (R5).
- Parent rows wrapped in `.parent-row` (flex row) to sit the Add button alongside.
- All Add buttons share a compact `.add-button` style: small grey button that turns green on hover/focus, matching
  the ECL editor's own add buttons.

### 6.2 `IMViewerLink.vue`

- New `action: "emit"`: a plain click emits `clicked(iri)` instead of navigating.
- Click priority: ctrl/cmd → `view` (always, R3); `action="view"` → `view`; `action="emit"` → emit; otherwise `select`.
- New optional `summary` prop: when the caller already holds a `SearchResultSummary` it is shown on hover without an
  API call.
- Hover now uses `EntityOverlaySummary` instead of the library `OverlaySummary` / `useOverlay`.

### 6.3 `EntityOverlaySummary.vue` (new)

PrimeVue `Popover` showing iri, code, description, scheme and status.

- `show(event, conceptOrIri)` waits 500 ms (`SHOW_DELAY_MS`) before appearing so it doesn't flash as the pointer passes
  over.
- Given an iri it fetches `EntityService.getEntitySummary`; given a summary it uses it directly.
- A `requestId` counter, bumped on every show/hide, discards slow responses that arrive after the pointer has left.
- Because the delayed callback runs after the event has finished dispatching, the target element is captured up front
  and handed to `popover.show` explicitly; it is only shown if the target is still visible (`checkVisibility()`).
- `hide()` runs on unmount.

### 6.4 `MembersComparison.vue`

Aligned with the new link behaviour so the two screens behave the same:

- The Name column now renders an `IMViewerLink` (`action="emit"`, `:summary="data"`) labelled `code | name`; a click
  opens the hierarchy panel (`selectedIri`), ctrl-click opens the details, hover shows the summary with no fetch.
- The link is wrapped in `<span @click.stop>` so a ctrl-click is not also handled by the row-click handler (which
  would open the concept twice).
- Long labels truncate with an ellipsis.

## 7. Adding a concept

### 7.1 `addSiblingToIs(node, anchorIri, concept)` – `src/helpers/buildQuery.ts`

```
if concept has no iri                     → ignore
if node has no in list                    → addConceptToIs(node, concept)
                                            (is.iri moves into in[0], new concept appended; a duplicate of is.iri is ignored)
if concept already in node.in             → ignore
if anchor found in node.in at index i     → node.in.splice(i, 0, concept)       (insert immediately before)
else (anchor no longer in list)           → node.in.push(concept)
```

Entries are written via `toInEntry` (`{ iri, name? }`), so no tree or summary data leaks into the query. `entails`
and any other properties of the `is` node are left alone.

Example (TR1), anchor = Original concept:

```
{ "is": { "entails": "<<", "iri": "…#originalConcept", "name": "Original concept" } }
```

->

```
{ "is": { "entails": "<<", "in": [
    { "iri": "…#originalConcept", "name": "Original concept" },
    { "iri": "…#newConcept",      "name": "New concept" } ] } }
```

Example (TR2), `in = [A, B, C]`, anchor = B, add D → `[A, D, B, C]`.

### 7.2 `ECLBuilder.addFromHierarchy(treeNode)`

1. No anchor or no `treeNode.key` → do nothing.
2. Guard against a stale anchor: if `anchor.node` is no longer reachable from `build` (`containsNode`, a raw-object
   walk with cycle protection) the clause was deleted or replaced. The anchor is cleared, which hides the Add
   buttons, and nothing is added.
3. Otherwise `anchor.addSibling({ iri: treeNode.key, name: treeNode.label })`.

After the first addition to a single-concept clause the clause switches to list mode: the `ConceptSelector` + sitemap
button are replaced by the `in` list. The anchor still refers to the same `is` node and iri, so it stays highlighted in
the list and further additions continue to work.

## 8. Testing

Unit tests (`tests/unit/helpers/buildQueryIsIn.spec.ts`, `describe("addSiblingToIs")`):

- single `is.iri` → `in: [original, new]`, `iri`/`name` removed, `entails` kept (TR1)
- inserts immediately before the clicked concept (TR2), including when the clicked concept is first
- appends when the clicked concept is no longer in the list
- ignores duplicates and concepts without an iri, in both list and single shapes

Not yet covered (candidates for component tests / e2e):

- `ECLBuilder` panel open/close, anchor highlighting, `addFromHierarchy` stale-anchor guard
- `IMViewerLink` `action="emit"` and ctrl-click precedence
- `SecondaryTree` parent / alternate-parent Add buttons and the `TreeNode` payload
- `EntityOverlaySummary` delay and late-response cancellation

Useful test ids: `ecl-builder-hierarchy`, `hierarchy-anchor`, `close-hierarchy-button`, `show-hierarchy-button`,
`list-concept`, `add-button`, `add-parent-button`, `add-alt-parent-button`, `concept-overlay-summary`,
`members-comparison-hierarchy`.

## 9. Known behaviour and open questions

1. **Ordering after a single → list conversion.** TR1 appends the new concept *after* the original, but TR2 then inserts
   *before* the anchor. With anchor A: first Add X → `[A, X]`; second Add Y → `[Y, A, X]`. This follows both rules
   literally but the order looks inconsistent. Options: always insert before the anchor (change TR1), or always insert
   after it. Order has no effect on the ECL semantics, so this is cosmetic.
2. **Silent no-ops.** Adding a duplicate, or adding after the anchor's clause was deleted, does nothing with no
   feedback.
   A toast or disabling Add on concepts already in the list may be wanted.
3. **No undo / no "added" indicator** in the tree; the user sees the result only in the editor list.
4. **`entails` is per clause.** Siblings inherit the clause's `entails` (e.g. `<<`); there is no per-concept choice.
5. Requirement section *For requirement 4*, item 3, is blank in the requirements document; confirm nothing is missing.

## 10. Out of scope / unrelated changes in the same working tree

- `EclService.optimiseEclQuery` (new endpoint wrapper) – not used by this feature.
- `BooleanMatchEditor.vue` – import reordering only.
- `components.d.ts` – auto-generated registration of `SharedEntityOverlaySummary`.
