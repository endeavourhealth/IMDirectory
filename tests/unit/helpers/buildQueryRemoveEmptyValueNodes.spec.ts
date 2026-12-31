import { describe, expect, it } from "vitest";
import { Entail } from "@endeavour/vue-library/enums";
import { type Query, type Where } from "@endeavour/vue-library/models";
import { isEmptyValueNode, removeEmptyValueNodes } from "@/helpers/buildQuery";

const A = { iri: "http://snomed.info/sct#1", name: "A" };
const B = { iri: "http://snomed.info/sct#2", name: "B" };
const FINDING_SITE = "http://snomed.info/sct#363698007";
const PLACEHOLDER = { entails: Entail.descendantsOrSelfOf };

describe("isEmptyValueNode", () => {
  it("is true for a placeholder or a missing node", () => {
    expect(isEmptyValueNode(undefined)).toBe(true);
    expect(isEmptyValueNode({ ...PLACEHOLDER })).toBe(true);
    expect(isEmptyValueNode({ name: "typed text only" })).toBe(true);
  });

  it("is false for a concept, parameter or sub query", () => {
    expect(isEmptyValueNode({ ...A })).toBe(false);
    expect(isEmptyValueNode({ parameter: "$value" })).toBe(false);
    expect(isEmptyValueNode({ query: { is: { ...A } } })).toBe(false);
  });
});

describe("removeEmptyValueNodes", () => {
  it("removes unselected values next to selected ones", () => {
    const query: Query = {
      is: { ...A },
      where: { iri: FINDING_SITE, is: [{ ...A }, { ...PLACEHOLDER }, { ...B }, {}] }
    };
    removeEmptyValueNodes(query);
    expect(query.where!.is!.map(value => value.iri)).toEqual([A.iri, B.iri]);
  });

  it("keeps one placeholder when no value has been selected, so the refinement is dropped as before", () => {
    const query: Query = { where: { iri: FINDING_SITE, is: [{ ...PLACEHOLDER }, {}] } };
    removeEmptyValueNodes(query);
    expect(query.where!.is).toEqual([PLACEHOLDER]);
  });

  it("cleans refinements nested in booleans and sub queries", () => {
    const inner: Where = { iri: FINDING_SITE, is: [{ ...PLACEHOLDER }, { ...B }] };
    const query: Query = {
      or: [{ is: { ...A }, where: { and: [{ iri: FINDING_SITE, is: [{ ...A }, {}] }] } }, { is: { query: { where: inner } } }]
    };
    removeEmptyValueNodes(query);
    expect(query.or![0].where!.and![0].is!.map(value => value.iri)).toEqual([A.iri]);
    expect(inner.is!.map(value => value.iri)).toEqual([B.iri]);
  });

  it("leaves the single is of a match alone", () => {
    const query: Query = { or: [{ is: { ...PLACEHOLDER } }, { is: { ...A } }] };
    removeEmptyValueNodes(query);
    expect(query.or![0].is).toEqual(PLACEHOLDER);
  });

  it("returns the same query object", () => {
    const query: Query = { where: { iri: FINDING_SITE, is: [{ ...A }] } };
    expect(removeEmptyValueNodes(query)).toBe(query);
  });
});
