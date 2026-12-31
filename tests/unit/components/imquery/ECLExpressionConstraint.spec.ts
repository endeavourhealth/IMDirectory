import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, reactive } from "vue";
import { Bool, Entail, IM } from "@endeavour/vue-library/enums";
import { type Query } from "@endeavour/vue-library/models";
import ECLExpressionConstraint from "@/components/imquery/ECLExpressionConstraint.vue";
import injectionKeys from "@/injectionKeys/injectionKeys";
import { EntityService } from "@/services";

const A = { iri: "http://snomed.info/sct#1", name: "A" };
const B = { iri: "http://snomed.info/sct#2", name: "B" };
const C = { iri: "http://snomed.info/sct#3", name: "C" };

const ConceptSelectorStub = defineComponent({
  name: "ConceptSelector",
  props: ["node", "parent", "showEntailment"],
  emits: ["update:node", "updateMatch"],
  setup(_, { expose }) {
    expose({ focus: vi.fn() });
  },
  template: '<div data-testid="concept-selector" />'
});

const IMViewerLinkStub = defineComponent({
  name: "IMViewerLink",
  props: ["iri", "label", "action"],
  emits: ["clicked"],
  template: '<a data-testid="viewer-link" @click="$emit(\'clicked\')">{{ label }}</a>'
});

const ButtonStub = defineComponent({
  props: ["label", "icon", "severity", "text", "type"],
  template: "<button>{{ label }}</button>"
});

const hierarchy = { isAnchor: vi.fn(() => false), showHierarchy: vi.fn() };

function mountConstraint(match: Query, extraProps: Record<string, unknown> = {}) {
  return mount(ECLExpressionConstraint, {
    props: { match, index: 0, parentIndex: 0, rootBool: false, ...extraProps },
    global: {
      stubs: {
        ConceptSelector: ConceptSelectorStub,
        IMViewerLink: IMViewerLinkStub,
        Button: ButtonStub,
        Select: true,
        Checkbox: true,
        BooleanEditor: true,
        ECLRefinement: true
      },
      directives: { tooltip: {} },
      provide: { [injectionKeys.eclHierarchy as symbol]: hierarchy }
    }
  });
}

describe("ECLExpressionConstraint", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.spyOn(EntityService, "getPartialEntity").mockResolvedValue({ iri: A.iri, [IM.HAS_STATUS]: [{ iri: IM.ACTIVE }] } as any);
    hierarchy.isAnchor.mockReturnValue(false);
  });

  it("shows a single concept as a list row", () => {
    const wrapper = mountConstraint(reactive<Query>({ is: { entails: Entail.descendantsOrSelfOf, ...A } }));
    const rows = wrapper.findAll('[data-testid="list-concept"]');
    expect(rows).toHaveLength(1);
    expect(rows[0].text()).toContain("A");
    expect(wrapper.find('[data-testid="edit-concept-button"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="remove-from-list-button"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="concept-selector"]').exists()).toBe(false);
  });

  it("shows an empty clause as a concept selector with no edit button", () => {
    const wrapper = mountConstraint(reactive<Query>({ is: { entails: Entail.descendantsOrSelfOf } }));
    expect(wrapper.find('[data-testid="empty-concept-row"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="concept-selector"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="edit-concept-button"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="add-to-list-button"]').exists()).toBe(false);
  });

  it("shows the attribute and to list buttons on the concept's row", () => {
    const wrapper = mountConstraint(reactive<Query>({ is: { ...A } }));
    const actions = wrapper.findAll(".is-list-actions");
    expect(actions).toHaveLength(1);
    expect(actions[0].find('[data-testid="add-refinement-button"]').exists()).toBe(true);
    expect(actions[0].find('[data-testid="add-to-list-button"]').exists()).toBe(true);
  });

  it("to list adds the picked concept as a new clause after this one in the parent's or list", async () => {
    const parent = reactive<Query>({ or: [{ is: { ...A } }, { is: { ...B } }] });
    const wrapper = mountConstraint(parent.or![0], { parent, parentOperator: Bool.or });
    await wrapper.find('[data-testid="add-to-list-button"]').trigger("click");
    const selector = wrapper.findComponent(ConceptSelectorStub);
    selector.props("node").iri = C.iri;
    selector.props("node").name = C.name;
    selector.vm.$emit("updateMatch");
    await nextTick();
    expect(parent.or!.map(clause => clause.is?.iri)).toEqual([A.iri, C.iri, B.iri]);
  });

  it("to list on a root clause turns it into an or group", async () => {
    const match = reactive<Query>({ is: { ...A, entails: Entail.descendantsOrSelfOf } });
    const wrapper = mountConstraint(match);
    await wrapper.find('[data-testid="add-to-list-button"]').trigger("click");
    const selector = wrapper.findComponent(ConceptSelectorStub);
    selector.props("node").iri = B.iri;
    selector.props("node").name = B.name;
    selector.vm.$emit("updateMatch");
    await nextTick();
    expect(match.is).toBeUndefined();
    expect(match.or!.map(clause => clause.is?.iri)).toEqual([A.iri, B.iri]);
    expect(match.or![1].is?.entails).toBe(Entail.descendantsOrSelfOf);
  });

  it("deleting the only concept at the root removes the clause's concept", async () => {
    const match = reactive<Query>({ is: { ...A } });
    const wrapper = mountConstraint(match);
    await wrapper.find('[data-testid="remove-from-list-button"]').trigger("click");
    expect(match.is).toBeUndefined();
  });

  it("deleting the only concept in a boolean group removes the clause from its parent", async () => {
    const parent = reactive<Query>({ or: [{ is: { ...A } }, { is: { ...B } }] });
    const wrapper = mountConstraint(parent.or![0], { parent, parentOperator: Bool.or });
    await wrapper.find('[data-testid="remove-from-list-button"]').trigger("click");
    expect(parent.or).toHaveLength(1);
    expect(parent.or![0].is?.iri).toBe(B.iri);
  });

  it("edit of a single concept replaces is.iri and re-points the hierarchy if it was the anchor", async () => {
    const match = reactive<Query>({ is: { entails: Entail.descendantsOrSelfOf, ...A } });
    hierarchy.isAnchor.mockReturnValue(true);
    const wrapper = mountConstraint(match);
    await wrapper.find('[data-testid="edit-concept-button"]').trigger("click");
    const selector = wrapper.findComponent(ConceptSelectorStub);
    selector.props("node").iri = B.iri;
    selector.props("node").name = B.name;
    selector.vm.$emit("updateMatch");
    await nextTick();
    expect(match.is).toEqual({ entails: Entail.descendantsOrSelfOf, ...B });
    expect(hierarchy.showHierarchy).toHaveBeenCalledWith(expect.objectContaining({ iri: B.iri, name: B.name }));
  });

  it("cancelling an edit leaves the concept unchanged", async () => {
    const match = reactive<Query>({ is: { ...A } });
    const wrapper = mountConstraint(match);
    await wrapper.find('[data-testid="edit-concept-button"]').trigger("click");
    await wrapper.find('[data-testid="cancel-edit-concept-button"]').trigger("click");
    expect(wrapper.findComponent(ConceptSelectorStub).exists()).toBe(false);
    expect(match.is).toEqual(A);
  });

  it("appends inactive after the term when the concept is inactive", async () => {
    vi.mocked(EntityService.getPartialEntity).mockResolvedValue({ iri: A.iri, [IM.HAS_STATUS]: [{ iri: IM.INACTIVE }] } as any);
    const wrapper = mountConstraint(reactive<Query>({ is: { ...A } }));
    await flushPromises();
    expect(EntityService.getPartialEntity).toHaveBeenCalledWith(A.iri, [IM.HAS_STATUS]);
    expect(wrapper.find('[data-testid="concept-inactive"]').text()).toBe("inactive");
  });

  it("shows no inactive tag for an active concept", async () => {
    const wrapper = mountConstraint(reactive<Query>({ is: { ...A } }));
    await flushPromises();
    expect(wrapper.find('[data-testid="concept-inactive"]').exists()).toBe(false);
  });
});
