import { createTestingPinia } from "@pinia/testing";
import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { type Query } from "@endeavour/vue-library/models";
import PrimeVue from "primevue/config";
import ToastService from "primevue/toastservice";
import ECLBuilder from "@/components/imquery/ECLBuilder.vue";
import EclService from "@/services/EclService";
import QueryService from "@/services/QueryService";
import SetService from "@/services/SetService";
import { createTestRouter } from "../../TestMethods";

const toastAdd = vi.fn();
vi.mock("primevue/usetoast", () => ({ useToast: () => ({ add: toastAdd }) }));
vi.mock("primevue/usedialog", () => ({ useDialog: () => ({ open: vi.fn() }) }));

const HOME_SET = "http://endhealth.info/im#HomeSet";
const OTHER_SET = { iri: "http://endhealth.info/im#OtherSet", name: "Other set" };
const A = { iri: "http://snomed.info/sct#1", name: "A" };
const B = { iri: "http://snomed.info/sct#2", name: "B" };

const DialogStub = defineComponent({ template: "<div><slot name='header' /><slot /><slot name='footer' /></div>" });
const ButtonStub = defineComponent({ props: ["label"], template: "<button>{{ label }}</button>" });
const DirectorySearchDialogStub = defineComponent({
  name: "DirectorySearchDialog",
  props: ["showDialog", "imQuery", "rootEntities"],
  emits: ["update:selected", "update:showDialog", "cancel"],
  template: "<div data-testid='directory-search-dialog' />"
});

/** The build each tidy-up call received, so the test can check what was merged */
const tidied: Query[] = [];

function mountBuilder(query: Query) {
  return shallowMount(ECLBuilder, {
    props: { showDialog: true, query, setIri: HOME_SET },
    global: {
      // The vue-library's own composables use the real toast service, which the useToast mock above does not reach
      plugins: [createTestingPinia(), createTestRouter(), PrimeVue, ToastService],
      stubs: { Dialog: DialogStub, Button: ButtonStub, DirectorySearchDialog: DirectorySearchDialogStub },
      directives: { tooltip: {} }
    }
  });
}

async function importSet(wrapper: ReturnType<typeof mountBuilder>, set: { iri: string; name?: string }) {
  await wrapper.find('[data-testid="ecl-import-set-button"]').trigger("click");
  const dialog = wrapper.findComponent(DirectorySearchDialogStub);
  expect(dialog.exists()).toBe(true);
  dialog.vm.$emit("update:selected", set);
  await flushPromises();
}

describe("ECLBuilder import set", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    toastAdd.mockReset();
    tidied.length = 0;
    vi.spyOn(EclService, "removeDuplicates").mockImplementation(async query => {
      tidied.push(JSON.parse(JSON.stringify(query)));
      return query;
    });
    vi.spyOn(QueryService, "flattenBooleans").mockImplementation(async query => query);
  });

  it("merges the selected set's query into the build and removes duplicates", async () => {
    vi.spyOn(SetService, "getQueryFromSet").mockResolvedValue({ is: { ...B } });
    const wrapper = mountBuilder({ is: { ...A } });
    await flushPromises();
    await importSet(wrapper, OTHER_SET);
    expect(SetService.getQueryFromSet).toHaveBeenCalledWith(OTHER_SET.iri);
    expect(EclService.removeDuplicates).toHaveBeenCalledTimes(1);
    expect(tidied[0].or?.map(clause => clause.is?.iri)).toEqual([A.iri, B.iri]);
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ severity: "success" }));
    expect(wrapper.findComponent(DirectorySearchDialogStub).exists()).toBe(false);
  });

  it("does not import the set being edited", async () => {
    const getQuery = vi.spyOn(SetService, "getQueryFromSet");
    const wrapper = mountBuilder({ is: { ...A } });
    await flushPromises();
    await importSet(wrapper, { iri: HOME_SET });
    expect(getQuery).not.toHaveBeenCalled();
    expect(EclService.removeDuplicates).not.toHaveBeenCalled();
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ severity: "warn" }));
  });

  it("shows an error and leaves the build alone when the query cannot be fetched", async () => {
    vi.spyOn(SetService, "getQueryFromSet").mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapper = mountBuilder({ is: { ...A } });
    await flushPromises();
    await importSet(wrapper, OTHER_SET);
    expect(EclService.removeDuplicates).not.toHaveBeenCalled();
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ severity: "error" }));
  });
});
