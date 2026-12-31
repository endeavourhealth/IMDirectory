# Quick Clause Creator - Specification

## 1 Background

The MatchContentEditor uses the WhereEditor to edit a query clause (referred to as a match clause aligned with the
cypher terminology)

The where editor initially displays a set of types relating to the query based type together with the properties. The
user can navigate the type tree and select a type or property.

The WhereEditor provides the means of adding additional boolean where clauses as well as ordering and selecting relative
values.

It would be a better user experience if a user can enter a free text clause definition. However, as there are layers of
complexity it is probably best to start by
selecting a main focus of the search clause, usually either a concept, a concept set, or a property.

## 2 Purpose of the quick clause editor

The purpose of the quick clause editor is the use case whereby the user has elected to add a clause to a query and this
the clause is undefined. By quickly
selecting the main focus of the clause, the user can be presented with the editor pre-populated.

## 3. Functional Requirements

| ID | Requirement                                                                                                                                                                                                                          |
|----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| R1 | When selecting a new clause, the user has a screen for Quick entry with an option to go to advanced editot. e.g. a tab.                                                                                                              |
| R2 | if the user does not find the quick entry they have a choce to move to the advanced editor sceeen                                                                                                                                    |
| R3 | Given free text of ≥ 2 characters, return candidate clause parameters ranked by relevance, then by weighting.                                                                                                                        |
| R4 | Text matches against type, property, set and concept labels and their synonyms (term codes).                                                                                                                                         |
| R5 | When text matches a concept, also offer (as an expansion  the sets that the concept is a member of (im:isMemberOf), each bound to its type + property. This is how "blood press" → Systolic blood pressure set → Observation.concept |
| R6 | Results are grouped by kind (Properties, Sets, Concepts) in that order. Within each group the most commonly used entries come first, using the weighting in §5.4.                                                                    
| R7 | Selecting a candidate yields a valid IMQ clause (§6). Sets use memberOf entailment; concepts use descendantsOrSelfOf                                                                                                                 |
| R8 | If autocomplete returns fewer than N results (default 5), or none, run a fuzzy search and append its new results, without duplicates (§5.3)                                                                                          |

## 4 Worked examples

**Example 1 – "blood press"**

| Kind    | Label shown                | Type        | Property | Value                    |
|---------|----------------------------|-------------|----------|--------------------------|
| Set     | Systolic blood pressure    | Observation | concept  | set `…#VSET_SystolicBP`  |
| Set     | Diastolic blood pressure   | Observation | concept  | set `…#VSET_DiastolicBP` |
| Concept | Systolic arterial pressure | Observation | concept  | concept `sn:271649006`   |

Selecting the first row produces:

```json
{
  "typeOf": {
    "iri": "http://endhealth.info/im#Observation",
    "name": "Observation"
  },
  "where": {
    "iri": "http://endhealth.info/im#concept",
    "name": "concept",
    "is": [
      {
        "iri": "http://endhealth.info/im#VSET_SystolicBP",
        "name": "Systolic blood pressure",
        "entails": "^"
      }
    ]
  }
}
```

(`"^"` is the JSON value of `Entail.memberOf`.)

**Example 2 – "age"**

| Kind     | Label shown   | Type    | Property |
|----------|---------------|---------|----------|
| Property | Age (Patient) | Patient | age      |

```json
{
  "typeOf": {
    "iri": "http://endhealth.info/im#Patient",
    "name": "Patient"
  },
  "where": {
    "iri": "http://endhealth.info/im#age",
    "name": "age"
  }
}
```

## 5 Technical requirements

1. New component as part of imquery
2. Called from MatchContentEditor IF the clause has not yet been defined i.e. match.draft= true
3. Text entry box with autocomplete functionality and debounce in line with autcompleteSearchinput.
4. Uses the IMAPI Clause controller API for retrieving results
5. Results to display with member count if its a set.
6. If it is a concept, the user should be able to expand the result to see the sets it is a member of.
7. Use IMViewerLink to display and enable use to drill down or launch in another tab.
8. If two or more properties are selected they must be against the same data model type (e.g. Patient or Observation)
9. The user should be able to view the hierarchy that a concept sets in to enable navigation. See membersComparison.vue
   as an example fo how it can work.
10. the user should be able to select more than one result into a "selected list" and to be able to remove from the
    list.
11. If a user selects a concept, property or set that has more than one path then the user would select from the paths.
11. A selected list can only be of one type (e.g. property, concept set, concept)
12. Once selected the user will save and the UI will move to the WhereEditor with the type properties and values
    populated


