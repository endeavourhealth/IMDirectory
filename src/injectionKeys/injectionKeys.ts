import type { InjectionKey, Ref } from "vue";

import type { GenericObject, Node, PropertyShape, TTEntity } from "@endeavour/vue-library/models";

import { type FormGenerator } from "@/models";

const editorValidity = Symbol("editorValidity") as InjectionKey<{
  validity: Ref<{ key: string; valid: boolean }[]>;
  updateValidity: (
    componentShape: PropertyShape,
    editorEntity: Ref<TTEntity>,
    valueVariableMap: Ref<Map<string, GenericObject>>,
    key: string,
    invalid: Ref<boolean>,
    validationErrorMessage: Ref<string | undefined>
  ) => Promise<void>;
  removeValidity: (data: { key: string; valid: boolean; message?: string }) => void;
  checkValidity: (
    componentShape: PropertyShape,
    editorEntity: Ref<TTEntity>,
    valueVariableMap: Ref<Map<string, GenericObject>>,
    key: string,
    invalid: Ref<boolean>,
    validationErrorMessage: Ref<string | undefined>
  ) => Promise<void>;
}>;
const editorEntity = Symbol("editorEntity") as InjectionKey<{
  editorEntity: Ref<TTEntity>;
  updateEntity: (data: TTEntity) => void;
  deleteEntityKey: (data: string) => void;
}>;
const valueVariableMap = Symbol("valueVariableMap") as InjectionKey<{
  valueVariableMap: Ref<Map<string, any>>;
  updateValueVariableMap: (key: string, value: any) => void;
  valueVariableHasChanged: (shape: PropertyShape, newVVMap: Ref<Map<string, GenericObject>>, oldVVMap: Ref<Map<string, GenericObject>>) => boolean;
}>;
const forceValidation = Symbol("forceValidation") as InjectionKey<{
  forceValidation: Ref<boolean>;
  validationCheckStatus: Ref<{ key: string; deferred: GenericObject }[]>;
  updateValidationCheckStatus: (key: string) => void;
  addPropertyToValidationCheckStatus: (property: PropertyShape) => void;
  removeValidationCheckStatus: (shape: PropertyShape) => void;
}>;
const fullShape = Symbol("fullShape") as InjectionKey<Ref<FormGenerator | undefined>>;
/** The concept in an ECL expression constraint clause whose hierarchy is being shown, and how to add a sibling to it */
export interface EclHierarchyAnchor {
  /** The clause's Query.is node holding the concept */
  node: Node;
  iri: string;
  name?: string;
  /** Adds a concept selected in the hierarchy as a sibling of this concept in the clause's in list */
  addSibling: (concept: { iri: string; name?: string }) => Promise<void>;
}
/** Lets nested ECL expression constraints show a concept's position in the hierarchy panel of the ECL builder */
const eclHierarchy = Symbol("eclHierarchy") as InjectionKey<{
  /** True if the concept iri in the given Query.is node is the one the hierarchy was opened from */
  isAnchor: (node: Node, iri: string) => boolean;
  showHierarchy: (anchor: EclHierarchyAnchor) => void;
}>;

export default {
  editorValidity,
  editorEntity,
  valueVariableMap,
  forceValidation,
  fullShape,
  eclHierarchy
};
