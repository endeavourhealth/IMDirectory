import { describe, expect, it } from "vitest";
import { Entail } from "@endeavour/vue-library/enums";
import { type Query } from "@endeavour/vue-library/models";
import { mergeQuery } from "@/helpers/buildQuery";

const A = { iri: "http://snomed.info/sct#1", name: "A" };
const B = { iri: "http://snomed.info/sct#2", name: "B" };
const C = { iri: "http://snomed.info/sct#3", name: "C" };
const D = { iri: "http://snomed.info/sct#4", name: "D" };
const FINDING_SITE = "http://snomed.info/sct#363698007";

function iris(clauses: Query[] | undefined): (string | undefined)[] {
  return (clauses ?? []).map(clause => clause.is?.iri);
}

describe("mergeQuery", () => {
  it("adds the imported or clauses to the home or", () => {
    const home: Query = { or: [{ is: { ...A } }, { is: { ...B } }] };
    mergeQuery(home, { or: [{ is: { ...C } }, { is: { ...D } }] });
    expect(iris(home.or)).toEqual([A.iri, B.iri, C.iri, D.iri]);
  });

  it("adds an imported query with no or as one more or clause", () => {
    const home: Query = { or: [{ is: { ...A } }] };
    mergeQuery(home, { is: { ...C, entails: Entail.descendantsOrSelfOf } });
    expect(iris(home.or)).toEqual([A.iri, C.iri]);
    expect(home.or![1].is?.entails).toBe(Entail.descendantsOrSelfOf);
  });

  it("wraps a home with a single clause in a new or, keeping its is object and attributes", () => {
    const is = { ...A };
    const where = { iri: FINDING_SITE, is: [{ ...D }] };
    const home: Query = { uuid: "home", is, where };
    mergeQuery(home, { is: { ...B } });
    expect(home.uuid).toBe("home");
    expect(home.is).toBeUndefined();
    expect(home.where).toBeUndefined();
    expect(iris(home.or)).toEqual([A.iri, B.iri]);
    expect(home.or![0].is).toBe(is);
    expect(home.or![0].where).toBe(where);
  });

  it("wraps a home and group as the first or clause", () => {
    const home: Query = { and: [{ is: { ...A } }, { is: { ...B } }] };
    mergeQuery(home, { or: [{ is: { ...C } }] });
    expect(home.and).toBeUndefined();
    expect(home.or).toHaveLength(2);
    expect(iris(home.or![0].and)).toEqual([A.iri, B.iri]);
    expect(home.or![1].is?.iri).toBe(C.iri);
  });

  it("keeps an imported or group with its own attributes as one clause", () => {
    const home: Query = { or: [{ is: { ...A } }] };
    const where = { iri: FINDING_SITE, is: [{ ...D }] };
    mergeQuery(home, { or: [{ is: { ...B } }, { is: { ...C } }], where });
    expect(home.or).toHaveLength(2);
    expect(iris(home.or![1].or)).toEqual([B.iri, C.iri]);
    expect(home.or![1].where).toEqual(where);
  });

  it("gives an empty home the imported definition", () => {
    const home: Query = { uuid: "home", is: { entails: Entail.descendantsOrSelfOf } };
    mergeQuery(home, { or: [{ is: { ...B } }, { is: { ...C } }] });
    expect(home.uuid).toBe("home");
    expect(home.is).toBeUndefined();
    expect(iris(home.or)).toEqual([B.iri, C.iri]);
  });

  it("drops set-level fields of the imported query", () => {
    const home: Query = { or: [{ is: { ...A } }] };
    const imported = { iri: "http://example.org/set", name: "Set", typeOf: { iri: "http://endhealth.info/im#Concept" }, is: { ...B } } as Query;
    mergeQuery(home, imported);
    expect(home.or![1]).toEqual({ uuid: expect.any(String), is: B });
    expect(home.iri).toBeUndefined();
    expect(home.name).toBeUndefined();
  });

  it("gives every imported clause a uuid and does not change the imported query", () => {
    const home: Query = { or: [{ uuid: "a", is: { ...A } }] };
    const imported: Query = { or: [{ is: { ...B } }, { and: [{ is: { ...C } }, { is: { ...D } }] }] };
    mergeQuery(home, imported);
    expect(home.or![1].uuid).toBeTruthy();
    expect(home.or![2].uuid).toBeTruthy();
    expect(home.or![2].and!.every(clause => clause.uuid)).toBe(true);
    expect(imported.or![0].uuid).toBeUndefined();
  });
});
