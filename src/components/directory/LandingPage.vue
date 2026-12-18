<template>
  <div id="landing-page-container">
    <div id="landing-content">
      <div id="shortcuts-container" class="app-card">
        <h2 class="title">Quick links</h2>
        <div class="shortcuts">
          <template v-for="(shortcut, index) of shortcuts" v-bind:key="index">
            <Shortcut
              :icon="shortcut.icon"
              :label="shortcut.label"
              :command="shortcut.command"
              :url="shortcut.url"
              :color="shortcut.color"
              :size="shortcut.size"
              :newTab="shortcut.newTab"
            />
          </template>
        </div>
      </div>
      <div class="app-card landing-card">
        <RecentActivity />
      </div>
      <div class="app-card landing-card">
        <Favourites />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Ref, ref } from "vue";

import { IM, NAMESPACE, SHACL } from "@endeavour/vue-library/enums";
import { getColourFromType, getFAIconFromType } from "@endeavour/vue-library/helpers";

import Favourites from "@/components/directory/landingPage/Favourites.vue";
import RecentActivity from "@/components/directory/landingPage/RecentActivity.vue";
import Shortcut from "@/components/directory/landingPage/Shortcut.vue";
import { useDirectService } from "@/composables/useDirectService";

const directService = useDirectService();

const shortcuts: Ref<{ label: string; icon: string | string[]; url?: string; command?: () => void; color: string; size: number; newTab?: boolean }[]> = ref([
  {
    label: "Ontology",
    icon: getFAIconFromType([{ iri: IM.CONCEPT }]),
    command: () => directService.select(NAMESPACE.IM + "HealthModelOntology"),
    color: getColourFromType([{ iri: IM.CONCEPT }]),
    size: 2
  },
  {
    label: "Sets",
    icon: getFAIconFromType([{ iri: IM.SET }]),
    command: () => directService.select(IM.MODULE_SETS),
    color: getColourFromType([{ iri: IM.SET }]),
    size: 2
  },
  {
    label: "Health records",
    icon: getFAIconFromType([{ iri: SHACL.NODESHAPE }]),
    command: () => directService.select(IM.HEALTH_RECORDS),
    color: getColourFromType([{ iri: SHACL.NODESHAPE }]),
    size: 2
  },
  {
    label: "Queries",
    icon: getFAIconFromType([{ iri: IM.QUERY }]),
    command: () => directService.select(IM.MODULE_QUERIES),
    color: getColourFromType([{ iri: IM.QUERY }]),
    size: 2
  },
  {
    label: "Creator",
    icon: "fa-duotone fa-circle-plus",
    command: () => directService.create(),
    color: "var(--p-orange-500)",
    size: 2
  },
  {
    label: "Code templates",
    icon: "fa-duotone fa-code",
    command: () => directService.codeGenerator(),
    color: "var(--p-teal-500)",
    size: 2
  },
  {
    label: "ASSIGN UPRN",
    icon: "fa-duotone fa-map-location-dot",
    command: () => directService.uprn(),
    color: "var(--p-red-500)",
    size: 2
  },
  {
    label: "Endeavour Predict",
    icon: "fa-duotone fa-calculator",
    url: "https://calculator.endeavourpredict.org",
    color: "var(--p-blue-300)",
    size: 2,
    newTab: true
  },
  {
    label: "Wiki",
    icon: "/logos/ship-small.png",
    url: "https://wiki.endeavourhealth.org/index.php?title=Welcome_to_the_Endeavour_Health_knowledge_base",
    color: "var(--p-blue-500)",
    size: 2,
    newTab: true
  }
]);
</script>

<style scoped>
#landing-page-container {
  height: 100%;
  width: 100%;
  overflow: auto;
}

#landing-content {
  min-height: 100%;
  width: 100%;
  display: flex;
  flex-flow: column nowrap;
  justify-content: flex-start;
  gap: 0.75rem;
  padding: 0.75rem;
  background: var(--p-surface-100);
}

:global(.my-app-dark #landing-content) {
  background: var(--p-surface-950);
}

.landing-card {
  padding: 0;
}

#shortcuts-container {
  display: flex;
  flex-flow: column nowrap;
  width: 100%;
  flex: 0 0 auto;
  padding: 0.75rem 1rem;
  gap: 0.5rem;
}

.shortcuts {
  display: flex;
  flex-flow: row wrap;
  gap: 0.5rem;
}

.title {
  font-size: 1.0625rem;
  font-weight: 700;
  margin: 0;
}
</style>
