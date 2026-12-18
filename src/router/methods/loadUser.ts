import { RouteLocationNormalized, RouteLocationRaw, START_LOCATION } from "vue-router";
import { useUserStore } from "@endeavour/vue-library/stores";
import { SecurityService } from "@/services";

export interface LoadedUser {
  /** IMAPI accepted the access token but not the account */
  accountRejected: boolean;
}

// One lookup per page load, shared by the router and the root view
const loads = new WeakMap<object, Promise<LoadedUser>>();

let deferredSignIn: string | undefined;

export function loadUser(): Promise<LoadedUser> {
  const userStore = useUserStore();
  let load = loads.get(userStore);
  if (!load) {
    load = fetchUser();
    loads.set(userStore, load);
  }
  return load;
}

async function fetchUser(): Promise<LoadedUser> {
  const userStore = useUserStore();
  if (!userStore.currentUser) {
    try {
      const user = await SecurityService.getUser(true);
      if (user) userStore.updateCurrentUser(user);
    } catch (e: any) {
      // 401: IMAPI accepted the token but not the account (e.g. one from another Casdoor organisation). No token is a 403.
      if (e?.response?.status === 401) return { accountRejected: true };
      console.log("No user session found");
    }
  }
  return { accountRejected: false };
}

/**
 * Must run before the guards that look at who is signed in: on a direct page load nothing else has fetched the user yet.
 * Returns where to redirect to, if anywhere.
 */
export async function resolveUser(to: RouteLocationNormalized, from: RouteLocationNormalized): Promise<RouteLocationRaw | undefined> {
  const { accountRejected } = await loadUser();
  const isProtected = !to.matched.some(record => record.meta.public) && to.matched.some(record => record.meta.requiresAuth || record.meta.requiresRole);
  if (!isProtected || useUserStore().isLoggedIn) return undefined;
  if (accountRejected) return { name: "UserUnauthorised" };
  // On the first navigation the root view, which hosts the sign-in prompt, does not exist yet. Open it first and prompt from there.
  if (from === START_LOCATION) {
    deferredSignIn = to.fullPath;
    return { path: "/directory" };
  }
  return undefined;
}

/** The page a signed-out visitor was heading for when the app loaded, once */
export function takeDeferredSignIn(): string | undefined {
  const path = deferredSignIn;
  deferredSignIn = undefined;
  return path;
}
