import { AlertDialog } from "@endeavour/vue-library/components";
import { useDialogStore } from "@endeavour/vue-library/stores";

import { Router } from "vue-router";

import { AuthService } from "@/services";

export async function directToLogin(router: Router, returnTo?: string) {
  const dialogStore = useDialogStore();
  console.log("directToLogin");
  await dialogStore
    .open(AlertDialog, {
      props: { modal: true, style: { width: "30vw" }, closable: false },
      data: {
        icon: "fa-regular fa-circle-exclamation",
        title: "Please sign in to continue",
        cancelButtonText: "Cancel",
        confirmButtonText: "Sign in",
        reverseButtons: true
      }
    })
    .then(async (result: any) => {
      if (result?.confirm) {
        console.log("redirecting to login");
        await AuthService.login(returnTo);
      } else {
        console.log("redirecting to landing page");
        await router.push("/directory");
      }
    });
}
