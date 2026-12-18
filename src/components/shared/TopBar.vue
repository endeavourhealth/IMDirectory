<template>
  <div id="topbar">
    <div id="topbar-start">
      <button type="button" class="brand" @click="toLandingPage" data-testid="im-logo">
        <img class="im-logo" src="/logos/Logo-object-empty.png" alt="IM logo" />
        <span>IM Directory</span>
      </button>
    </div>
    <div id="topbar-content">
      <slot name="content" />
    </div>
    <div id="topbar-end" class="topbar-end">
      <a
        v-if="isDevMode"
        class="env-badge"
        href="https://im.endhealth.co.uk"
        v-tooltip.bottom="'Development site: it may behave unexpectedly. Click to go to the live site.'"
        >DEVELOPMENT</a
      >
      <button
        type="button"
        class="bar-button"
        aria-label="Upload or download"
        aria-haspopup="true"
        v-tooltip.bottom="'Upload / download'"
        @click="uploadDownloadMenu.toggle($event)"
        data-testid="upload-download-button"
      >
        <IMFontAwesomeIcon icon="fa-duotone fa-arrow-down-up-across-line" />
      </button>
      <Menu ref="uploadDownloadMenu" id="upload-download-menu" :model="uploadDownloadItems" popup />
      <button
        type="button"
        class="bar-button"
        aria-label="Apps"
        aria-haspopup="true"
        v-tooltip.bottom="'Apps'"
        @click="appsMenu.toggle($event)"
        data-testid="apps-button"
      >
        <IMFontAwesomeIcon icon="fa-regular fa-grid-2" />
      </button>
      <Menu ref="appsMenu" id="apps-menu" :model="appItems" popup />
      <button
        type="button"
        class="bar-button"
        aria-label="Help"
        aria-haspopup="true"
        v-tooltip.bottom="'Help'"
        @click="helpMenu.toggle($event)"
        data-testid="help-menu"
      >
        <IMFontAwesomeIcon icon="fa-regular fa-circle-question" />
      </button>
      <Menu ref="helpMenu" id="help-menu-items" :model="helpItems" popup />
      <button
        type="button"
        class="bar-button"
        aria-label="Appearance"
        aria-haspopup="true"
        v-tooltip.bottom="'Appearance'"
        @click="appearance.toggle($event)"
        data-testid="appearance-menu"
      >
        <IMFontAwesomeIcon icon="fa-duotone fa-sliders" />
      </button>
      <Popover ref="appearance">
        <div class="flex w-72 flex-col gap-3">
          <div class="flex flex-col gap-1">
            <span class="text-sm font-semibold">Text size</span>
            <SelectButton v-model="fontSize" :options="fontSizes" option-label="label" option-value="value" :allow-empty="false" size="small" />
          </div>
          <div class="flex flex-col gap-1">
            <span class="text-sm font-semibold">Accent colour</span>
            <div class="flex flex-wrap gap-1">
              <button
                v-for="color in primaryColors"
                :key="color"
                type="button"
                class="swatch"
                :class="{ 'swatch-selected': currentPrimaryColor === color }"
                :style="{ backgroundColor: 'var(--p-' + color + '-500)' }"
                :aria-label="color"
                v-tooltip.top="color"
                @click="changePrimaryColor(color)"
              />
            </div>
          </div>
          <label class="flex items-center justify-between">
            <span class="text-sm font-semibold">Dark mode</span>
            <ToggleSwitch v-model="darkMode" />
          </label>
        </div>
      </Popover>
      <button
        v-if="isLoggedIn && isUser(currentUser)"
        id="account-button"
        type="button"
        class="bar-button"
        aria-label="Account"
        aria-haspopup="true"
        aria-controls="account-menu"
        @click="userMenu.toggle($event)"
        data-testid="account-menu-logged-in"
      >
        <img class="avatar" alt="" :src="currentUser.avatar" />
      </button>
      <button
        v-else
        type="button"
        class="bar-button"
        aria-haspopup="true"
        aria-controls="account-menu"
        @click="userMenu.toggle($event)"
        data-testid="account-menu"
      >
        <IMFontAwesomeIcon icon="fa-duotone fa-user" />
        <span>Sign in</span>
      </button>
      <Menu ref="userMenu" id="account-menu" :model="userItems" popup />
    </div>
    <Dialog header="Set namespace/package" :visible="showCodeDownload" :modal="true" :closable="false" id="code-download-dialog">
      <div class="flex flex-col gap-2">
        <label for="template">Template</label>
        <Select id="template" v-model="template" :options="templates" />
      </div>
      <div class="flex flex-col gap-2">
        <label for="namespace">Namespace/Package</label>
        <InputText id="namespace" type="text" v-model="namespace" autofocus />
      </div>
      <template #footer>
        <Button label="Cancel" icon="fa-regular fa-xmark" @click="showCodeDownload = false" class="p-button-text" />
        <Button label="Download" icon="fa-duotone fa-display-code" :disabled="!template" @click="generateAndDownload" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { Ref, computed, onMounted, ref } from "vue";
import { hasRole, isUser } from "@endeavour/vue-library";
import { AlertDialog, IMFontAwesomeIcon } from "@endeavour/vue-library/components";
import { useChangeFontSize, useChangeThemeOptions } from "@endeavour/vue-library/composables";
import { primaryColors } from "@endeavour/vue-library/constants";
import { FontSize, REPO, UserRole } from "@endeavour/vue-library/enums";
import { useDialogStore, useUserStore } from "@endeavour/vue-library/stores";
import type { MenuItem } from "primevue/menuitem";
import { useToast } from "primevue/usetoast";
import { useDirectService } from "@/composables/useDirectService";
import { AuthService, CodeGenService, FilerService, GithubService } from "@/services";
import { useSharedStore } from "@/stores/sharedStore";

const router = useRouter();
const userStore = useUserStore();
const sharedStore = useSharedStore();
const dialogStore = useDialogStore();
const toast = useToast();
const directService = useDirectService();

const currentUser = computed(() => userStore.currentUser);
const isLoggedIn = computed(() => userStore.isLoggedIn);
const isAdmin = computed(() => userStore.isAdmin);
const isDevMode = computed(() => sharedStore.isDevMode);
const currentPrimaryColor = computed(() => userStore.currentPrimaryColor);

const { changeFontSize } = useChangeFontSize();
const { changePrimaryColor, changeDarkMode } = useChangeThemeOptions();

const showCodeDownload = ref(false);
const namespace = ref();
const templates: Ref<string[]> = ref([]);
const template = ref();
const currentVersion: Ref<string | undefined> = ref();

const uploadDownloadMenu = ref();
const appsMenu = ref();
const helpMenu = ref();
const appearance = ref();
const userMenu = ref();

const fontSizes = [
  { label: "Small", value: FontSize.SMALL },
  { label: "Default", value: FontSize.MEDIUM },
  { label: "Large", value: FontSize.LARGE },
  { label: "Larger", value: FontSize.XL }
];

const fontSize = computed({
  get: () => userStore.currentFontSize,
  set: value => {
    if (value) changeFontSize(value);
  }
});
const darkMode = computed({
  get: () => userStore.darkMode,
  set: value => {
    changeDarkMode(value);
  }
});

const userItems = computed<MenuItem[]>(() =>
  isLoggedIn.value
    ? [
        { label: "My account", icon: "fa-solid fa-fw fa-user", command: () => goToMyProfile() },
        { label: "Sign out", icon: "fa-solid fa-fw fa-arrow-right-from-bracket", command: () => logout() }
      ]
    : [
        { label: "Sign in", icon: "fa-solid fa-fw fa-user", command: () => AuthService.login() },
        { label: "Register", icon: "fa-solid fa-fw fa-user-plus", command: () => AuthService.register() }
      ]
);

const uploadDownloadItems = computed<MenuItem[]>(() => [
  { label: "Download changes", icon: "fa-solid fa-fw fa-file-arrow-down", disabled: !isAdmin.value, command: () => downloadChanges() },
  {
    label: "Upload document",
    icon: "fa-solid fa-fw fa-file-arrow-up",
    disabled: !(isUser(currentUser.value) && hasRole(currentUser.value, UserRole.EDITOR)),
    command: () => directService.file()
  },
  { label: "Download code", icon: "fa-solid fa-fw fa-code", command: () => downloadCode() }
]);

const appItems = computed<MenuItem[]>(() => [
  { label: "Directory", icon: "fa-solid fa-fw fa-folder-open", command: () => router.push({ name: "Directory" }) },
  { label: "Creator", icon: "fa-solid fa-fw fa-circle-plus", command: () => directService.create() },
  { label: "Assign UPRN", icon: "fa-solid fa-fw fa-map-location-dot", command: () => directService.uprn() },
  { label: "Admin toolbox", icon: "fa-solid fa-fw fa-toolbox", visible: isAdmin.value, command: () => router.push({ name: "Admin" }) }
]);

const helpItems = computed<MenuItem[]>(() => [
  { label: "Report a bug", icon: "fa-solid fa-fw fa-bug", command: () => router.push({ name: "BugReport" }) },
  {
    label: currentVersion.value ? `Release notes (${currentVersion.value})` : "Release notes",
    icon: "fa-solid fa-fw fa-bullhorn",
    command: () => sharedStore.updateShowReleaseNotes(true)
  },
  { separator: true },
  { label: "Privacy policy", icon: "fa-solid fa-fw fa-shield-halved", command: () => router.push("/privacy") },
  { label: "Cookie policy", icon: "fa-solid fa-fw fa-file-lines", command: () => router.push("/cookies") },
  { label: "SNOMED agreement", icon: "fa-solid fa-fw fa-file-contract", command: () => router.push("/snomedLicense") },
  { label: "UPRN agreement", icon: "fa-solid fa-fw fa-file-contract", command: () => router.push("/uprn-agreement") },
  { separator: true },
  { label: "Cookie settings", icon: "fa-solid fa-fw fa-cookie-bite", command: () => sharedStore.updateShowCookieConsent(true) }
]);

onMounted(async () => {
  const latestRelease = await GithubService.getLatestRelease(REPO.IM_DIRECTORY);
  currentVersion.value = latestRelease?.version;
});

async function toLandingPage() {
  await router.push("/directory");
}

async function logout() {
  await dialogStore
    .open(AlertDialog, {
      props: { modal: true, style: { width: "30vw" }, closable: false },
      data: {
        title: "Sign out?",
        text: "You will need to sign in again to continue.",
        icon: "fa-regular fa-circle-question",
        confirmButtonText: "Sign out",
        cancelButtonText: "Cancel"
      }
    })
    .then(async result => {
      if (result.confirm) {
        userStore.updateCurrentUser(undefined);
        await AuthService.logout();
      }
    });
}

async function goToMyProfile() {
  window.location.href = await AuthService.profileUrl();
}

async function downloadCode() {
  templates.value = await CodeGenService.getCodeTemplateList();
  showCodeDownload.value = true;
}

async function generateAndDownload() {
  showCodeDownload.value = false;
  toast.add({ severity: "info", summary: "Preparing download", detail: "Generating files for download...", life: 3000 });
  let blob = await CodeGenService.generateCodeForAllModels(namespace.value, template.value);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "DmCodeGen.zip";
  link.click();
}

async function downloadChanges() {
  toast.add({ severity: "info", summary: "Preparing download", detail: "Zipping delta files for download...", life: 3000 });
  try {
    let blob = await FilerService.downloadDeltas();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "deltas.zip";
    link.click();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (err) {
    toast.add({ severity: "error", summary: "Download failed", detail: "File location not found, unable to download deltas", life: 3000 });
  }
}
</script>

<style scoped>
#topbar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 1rem;
  height: 3.25rem;
  padding: 0 0.75rem;
  background: var(--p-slate-900);
  color: var(--p-slate-200);
  border-bottom: 1px solid var(--p-slate-800);
}

#topbar-start {
  flex: none;
}

#topbar-content {
  height: 100%;
  flex: 1 1 auto;
  display: flex;
  min-width: 0;
  overflow: auto;
}

.topbar-end {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.25rem;
}

.brand,
.bar-button,
.env-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}

.brand {
  color: white;
  font-weight: 600;
  white-space: nowrap;
}

.im-logo {
  padding: 2px;
  border-radius: 50%;
  background: white;
  width: 1.75rem;
  height: 1.75rem;
}

.bar-button {
  justify-content: center;
  height: 2.25rem;
  min-width: 2.25rem;
  padding: 0 0.5rem;
  border-radius: var(--p-border-radius-md);
}

.bar-button:hover {
  background: var(--p-slate-800);
  color: white;
}

.avatar {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 50%;
}

.env-badge {
  margin-right: 0.5rem;
  padding: 0.125rem 0.5rem;
  border: 1px solid var(--p-amber-400);
  border-radius: var(--p-border-radius-md);
  color: var(--p-amber-300);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.swatch {
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 50%;
  cursor: pointer;
}

.swatch-selected {
  outline: 2px solid var(--p-text-color);
  outline-offset: 1px;
}
</style>

<!-- Content slotted into the dark bar by each view -->
<!-- eslint-disable-next-line vue-scoped-css/enforce-style-type -->
<style>
#topbar #topbar-content .title {
  font-size: 1.0625rem;
  white-space: nowrap;
}

#topbar #topbar-content .p-button-text {
  color: var(--p-slate-200);
}

#topbar #topbar-content .p-button-text:hover {
  background: var(--p-slate-800);
  color: white;
}
</style>
