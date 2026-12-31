import { describe, expect, it } from "vitest";
import { reactive } from "vue";
import { Entail } from "@endeavour/vue-library/enums";
import { type Query } from "@endeavour/vue-library/models";
import { findClauseByIs, findIsByIri, hasDefinition, insertSiblingClause, updateFocusConcepts } from "@/helpers/buildQuery";

const A = { iri: "http://snomed.info/sct#1", name: "A" };
const B = { iri: "http://snomed.info/sct#2", name: "B" };
const C = { iri: "http://snomed.info/sct#3", name: "C" };
const D = { iri: "http://snomed.info/sct#4", name: "D" };

/** The concept iris of a list of clauses, in order */
function iris(clauses: Query[] | undefined): (string | undefined)[] {
  return (clauses ?? []).map(clause => clause.is?.iri);
}

describe("buildQuery - sibling clauses", () => {
  describe("findClauseByIs", () => {
    it("finds the root clause", () => {
      const root: Query = { is: { ...A } };
      expect(findClauseByIs(root, root.is!)).toEqual({ clause: root, parent: undefined, key: undefined, index: 0 });
    });

    it("finds a nested clause with its parent list and index", () => {
      const inner: Query = { is: { ...C } };
      const group: Query = { or: [{ is: { ...B } }, inner] };
      const root: Query = { and: [{ is: { ...A } }, group] };
      expect(findClauseByIs(root, inner.is!)).toEqual({ clause: inner, parent: group, key: "or", index: 1 });
    });

    it("matches by identity, so a copy of the node is not found", () => {
      const root: Query = { is: { ...A } };
      expect(findClauseByIs(root, { ...A })).toBeUndefined();
    });

    it("matches a reactive proxy against the raw node", () => {
      const root = reactive<Query>({ or: [{ is: { ...A } }] });
      expect(findClauseByIs(root, root.or![0].is!)?.index).toBe(0);
    });
  });

  describe("findIsByIri", () => {
    it("finds the is node holding the concept in a nested clause", () => {
      const root: Query = { and: [{ is: { ...A } }, { or: [{ is: { ...B } }, { is: { ...C } }] }] };
      expect(findIsByIri(root, C.iri)).toBe(root.and![1].or![1].is);
    });

    it("prefers a node with the same entailment and falls back to any node with the iri", () => {
      const root: Query = { or: [{ is: { ...A, entails: Entail.descendantsOf } }, { is: { ...A, entails: Entail.descendantsOrSelfOf } }] };
      expect(findIsByIri(root, A.iri, Entail.descendantsOrSelfOf)).toBe(root.or![1].is);
      expect(findIsByIri(root, A.iri, Entail.ancestorsOf)).toBe(root.or![0].is);
    });

    it("returns undefined when no clause holds the concept", () => {
      expect(findIsByIri({ is: { ...A } }, B.iri)).toBeUndefined();
    });
  });

  describe("insertSiblingClause", () => {
    it("inserts a new clause before the anchor in an or list", () => {
      const root: Query = { or: [{ is: { ...A } }, { is: { ...B } }] };
      expect(insertSiblingClause(root, root.or![1].is!, C)).toBe(true);
      expect(iris(root.or)).toEqual([A.iri, C.iri, B.iri]);
      expect(root.or![1].is).toEqual({ ...C, entails: Entail.descendantsOrSelfOf });
      expect(root.or![1].uuid).toBeTruthy();
    });

    it("inserts after the anchor when asked", () => {
      const root: Query = { or: [{ is: { ...A } }, { is: { ...B } }] };
      insertSiblingClause(root, root.or![0].is!, C, "after");
      expect(iris(root.or)).toEqual([A.iri, C.iri, B.iri]);
    });

    it("gives the new clause descendants or self (<<) whatever the anchor's entailment", () => {
      const root: Query = { or: [{ is: { ...A, entails: Entail.descendantsOf } }] };
      insertSiblingClause(root, root.or![0].is!, B);
      expect(root.or![0].is).toEqual({ ...B, entails: Entail.descendantsOrSelfOf });
    });

    it("turns a root clause into an or group, keeping its is object and attributes", () => {
      const is = { ...A, entails: Entail.descendantsOrSelfOf };
      const where = { iri: "http://snomed.info/sct#363698007", is: [{ ...D }] };
      const root: Query = { uuid: "root", is, where };
      expect(insertSiblingClause(root, is, B)).toBe(true);
      expect(root.is).toBeUndefined();
      expect(root.where).toBeUndefined();
      expect(root.uuid).toBe("root");
      expect(iris(root.or)).toEqual([B.iri, A.iri]);
      expect(root.or![1].is).toBe(is);
      expect(root.or![1].where).toBe(where);
    });

    it("inserts into an and list the same way as an or list", () => {
      const anchor: Query = { is: { ...B } };
      const root: Query = { and: [{ is: { ...A } }, anchor] };
      insertSiblingClause(root, anchor.is!, C, "after");
      expect(iris(root.and)).toEqual([A.iri, B.iri, C.iri]);
      expect(root.and![1]).toBe(anchor);
    });

    it("keeps adding to the same or group after the anchor's clause was wrapped", () => {
      const root: Query = { is: { ...A } };
      const anchor = root.is!;
      insertSiblingClause(root, anchor, B);
      insertSiblingClause(root, anchor, C);
      expect(iris(root.or)).toEqual([B.iri, C.iri, A.iri]);
    });

    it("ignores the anchor's own concept and concepts without an iri", () => {
      const root: Query = { or: [{ is: { ...A } }, { is: { ...B } }] };
      expect(insertSiblingClause(root, root.or![0].is!, A)).toBe(false);
      expect(insertSiblingClause(root, root.or![0].is!, { name: "no iri" })).toBe(false);
      expect(iris(root.or)).toEqual([A.iri, B.iri]);
    });

    it("leaves a concept already in the list for rationaliseBooleans to remove", () => {
      const root: Query = { or: [{ is: { ...A } }, { is: { ...B } }] };
      expect(insertSiblingClause(root, root.or![0].is!, B)).toBe(true);
      expect(iris(root.or)).toEqual([B.iri, A.iri, B.iri]);
    });

    it("does nothing when the anchor is no longer in the query", () => {
      const root: Query = { is: { ...A } };
      expect(insertSiblingClause(root, { ...B }, C)).toBe(false);
      expect(root).toEqual({ is: A });
    });
  });

  describe("updateFocusConcepts", () => {
    it("returns the single iri", () => {
      expect(updateFocusConcepts({ is: { ...A } })).toEqual([A.iri]);
    });

    it("returns the iris of the clauses in a boolean group", () => {
      expect(updateFocusConcepts({ or: [{ is: { ...A } }, { and: [{ is: { ...B } }] }] })).toEqual([A.iri, B.iri]);
    });
  });

  describe("hasDefinition", () => {
    it("is true for a clause with a concept and false for an empty one", () => {
      expect(hasDefinition({ is: { ...A } })).toBe(true);
      expect(hasDefinition({ is: { entails: Entail.descendantsOrSelfOf } })).toBe(false);
    });
  });
});
