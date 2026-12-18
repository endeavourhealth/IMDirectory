<template>
  <div id="admin-toolbox" class="flex h-full w-full flex-col overflow-auto">
    <TopBar>
      <template #content>
        <div class="flex h-full w-full flex-row flex-nowrap items-center">
          <span class="title"><strong>Admin toolbox</strong></span>
        </div>
      </template>
    </TopBar>
    <div id="toolbox-container" class="flex flex-1 flex-row overflow-auto">
      <Menu :model="adminMenu" class="rounded-none border-t-0 border-b-0" />
      <div v-if="adminToolboxLoading" class="flex flex-1 flex-row items-center justify-center"><ProgressSpinner /></div>
      <router-view v-else />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { Ref, computed, ref } from "vue";
import type { MenuItem } from "primevue/menuitem";
import TopBar from "@/components/shared/TopBar.vue";
import { useLoadingStore } from "@/stores/loadingStore";

const router = useRouter();
const loadingStore = useLoadingStore();
const adminToolboxLoading = computed(() => loadingStore.adminToolboxLoading);

const adminMenu: Ref<MenuItem[]> = ref([
  { label: "Github", items: [{ label: "Update config", icon: "fa-brands fa-github", command: async () => await router.push({ name: "UpdateConfig" }) }] }
]);
</script>

<style scoped></style>
