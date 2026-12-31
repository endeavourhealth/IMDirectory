import type Tooltip from "primevue/tooltip";
import type StyleClass from "primevue/styleclass";
import type Ripple from "primevue/ripple";
import type { Directive } from "vue";

// Directives registered globally in main.ts via app.directive(...) are invisible to
// the Vue language tools unless declared here, which causes "unrecognised directive" warnings.
declare module "vue" {
  interface GlobalDirectives {
    vTooltip: typeof Tooltip;
    vStyleclass: typeof StyleClass;
    vRipple: typeof Ripple;
    // Registered by the vue3-clipboard plugin (app.use in main.ts), which ships no types.
    // Used as v-clipboard:copy (string), v-clipboard:success / v-clipboard:error (callbacks).
    vClipboard: Directive<HTMLElement, any>;
  }
}

export {};
