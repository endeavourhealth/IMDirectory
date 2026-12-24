import { beforeEach, describe, expect, it, vi } from "vitest";
import { Entail } from "@endeavour/vue-library/enums";
import { type Node, type Query } from "@endeavour/vue-library/models";
import { addConceptToIs, addSiblingToIs, normaliseIs, removeConceptFromIs, updateFocusConcepts } from "@/helpers/buildQuery";
import { SetService } from "@/services";

const A = { iri: "http://snomed.info/sct#1", name: "A" };
const B = { iri: "http://snomed.info/sct#2", name: "B" };
const C = { iri: "http://snomed.info/sct#3", name: "C" };

describe("buildQuery - Query.is / Query.is.in", () => {
  describe("addConceptToIs", () => {
    it("sets iri and name when the node has no concept", () => {
      const node: Node = { entails: Entail.descendantsOrSelfOf };
      addConceptToIs(node, A);
      expect(node).toEqual({ entails: Entail.descendantsOrSelfOf, ...A });
    });

    it("moves all concepts into the in list when a second is added", () => {
      const node: Node = { entails: Entail.descendantsOrSelfOf, ...A };
      addConceptToIs(node, B);
      expect(node).toEqual({ entails: Entail.descendantsOrSelfOf, in: [A, B] });
      expect(node.iri).toBeUndefined();
      expect(node.name).toBeUndefined();
    });

    it("appends to an existing in list", () => {
      const node: Node = { in: [{ ...A }, { ...B }] };
      addConceptToIs(node, C);
      expect(node.in).toEqual([A, B, C]);
    });

    it("ignores duplicates and concepts without an iri", () => {
      const single: Node = { ...A };
      addConceptToIs(single, A);
      expect(single).toEqual(A);

      const list: Node = { in: [{ ...A }, { ...B }] };
      addConceptToIs(list, B);
      addConceptToIs(list, { name: "no iri" });
      expect(list.in).toEqual([A, B]);
    });

    it("only stores iri and name in the in list", () => {
      const node: Node = { entails: Entail.descendantsOf, ...A };
      addConceptToIs(node, { ...B, entails: Entail.descendantsOf } as Node);
      expect(node.in).toEqual([A, B]);
    });
  });

  describe("removeConceptFromIs", () => {
    it("removes an entry and keeps the list when two or more remain", () => {
      const node: Node = { in: [{ ...A }, { ...B }, { ...C }] };
      removeConceptFromIs(node, 1);
      expect(node).toEqual({ in: [A, C] });
    });

    it("moves the last remaining concept back to iri and name", () => {
      const node: Node = { entails: Entail.descendantsOrSelfOf, in: [{ ...A }, { ...B }] };
      removeConceptFromIs(node, 1);
      expect(node).toEqual({ entails: Entail.descendantsOrSelfOf, ...A });
      expect(node.in).toBeUndefined();
    });

    it("ignores an out of range index", () => {
      const node: Node = { in: [{ ...A }, { ...B }] };
      removeConceptFromIs(node, 5);
      expect(node.in).toEqual([A, B]);
    });
  });

  describe("normaliseIs", () => {
    it("collapses a single entry in list", () => {
      const node: Node = { in: [{ ...A }] };
      normaliseIs(node);
      expect(node).toEqual(A);
    });

    it("removes an empty in list", () => {
      const node: Node = { in: [] };
      normaliseIs(node);
      expect(node).toEqual({});
    });

    it("merges iri into the in list when both are present", () => {
      const node: Node = { ...A, in: [{ ...B }, { ...C }] };
      normaliseIs(node);
      expect(node).toEqual({ in: [A, B, C] });
    });
  });

  describe("addSiblingToIs", () => {
    const D = { iri: "http://snomed.info/sct#4", name: "D" };
    let getDescendants: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      vi.restoreAllMocks();
      getDescendants = vi.spyOn(SetService, "getDescendants").mockResolvedValue([]);
    });

    it("creates an in list with the original concept followed by the new one when only is.iri exists", async () => {
      const node: Node = { entails: Entail.descendantsOrSelfOf, ...A };
      await addSiblingToIs(node, A.iri, B);
      expect(node).toEqual({ entails: Entail.descendantsOrSelfOf, in: [A, B] });
      expect(node.iri).toBeUndefined();
      expect(node.name).toBeUndefined();
    });

    it("inserts immediately before the clicked concept when the in list exists", async () => {
      const node: Node = { entails: Entail.descendantsOrSelfOf, in: [{ ...A }, { ...B }, { ...C }] };
      await addSiblingToIs(node, B.iri, D);
      expect(node.in).toEqual([A, D, B, C]);
    });

    it("inserts before the first concept when that was clicked", async () => {
      const node: Node = { in: [{ ...A }, { ...B }] };
      await addSiblingToIs(node, A.iri, C);
      expect(node.in).toEqual([C, A, B]);
    });

    it("appends when the clicked concept is no longer in the list", async () => {
      const node: Node = { in: [{ ...A }, { ...B }] };
      await addSiblingToIs(node, D.iri, C);
      expect(node.in).toEqual([A, B, C]);
    });

    it("ignores duplicates and concepts without an iri", async () => {
      const list: Node = { in: [{ ...A }, { ...B }] };
      await addSiblingToIs(list, B.iri, A);
      await addSiblingToIs(list, B.iri, { name: "no iri" });
      expect(list.in).toEqual([A, B]);

      const single: Node = { ...A };
      await addSiblingToIs(single, A.iri, A);
      expect(single).toEqual(A);
    });

    it("removes concepts that are descendants of the new sibling", async () => {
      getDescendants.mockResolvedValue([B.iri, C.iri]);
      const node: Node = { in: [{ ...A }, { ...B }, { ...C }] };
      await addSiblingToIs(node, B.iri, D);
      expect(node.in).toEqual([A, D]);
    });

    it("collapses back to iri and name when only the new sibling remains", async () => {
      getDescendants.mockResolvedValue([A.iri, B.iri]);
      const node: Node = { entails: Entail.descendantsOrSelfOf, in: [{ ...A }, { ...B }] };
      await addSiblingToIs(node, A.iri, D);
      expect(node).toEqual({ entails: Entail.descendantsOrSelfOf, ...D });
      expect(node.in).toBeUndefined();
    });

    it("keeps entries without an iri and the new sibling itself", async () => {
      getDescendants.mockResolvedValue([D.iri, B.iri]);
      const noIri = { name: "no iri" };
      const node: Node = { in: [{ ...A }, { ...B }, noIri] };
      await addSiblingToIs(node, A.iri, D);
      expect(node.in).toEqual([D, A, noIri]);
    });

    it("keeps the new sibling and the existing list when descendants cannot be fetched", async () => {
      getDescendants.mockRejectedValue(new Error("network"));
      vi.spyOn(console, "error").mockImplementation(() => {});
      const node: Node = { in: [{ ...A }, { ...B }] };
      await addSiblingToIs(node, B.iri, C);
      expect(node.in).toEqual([A, C, B]);
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe("updateFocusConcepts", () => {
    it("returns the iris of the in list", () => {
      const match: Query = { is: { in: [{ ...A }, { ...B }] } };
      expect(updateFocusConcepts(match)).toEqual([A.iri, B.iri]);
    });

    it("returns the single iri", () => {
      const match: Query = { is: { ...A } };
      expect(updateFocusConcepts(match)).toEqual([A.iri]);
    });
  });
});
