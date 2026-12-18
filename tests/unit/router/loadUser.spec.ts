import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteLocationNormalized, START_LOCATION } from "vue-router";
import { useUserStore } from "@endeavour/vue-library/stores";
import { loadUser, resolveUser, takeDeferredSignIn } from "@/router/methods/loadUser";
import { SecurityService } from "@/services";

const route = (meta: Record<string, unknown>, fullPath = "/creator") => ({ fullPath, matched: [{ meta }] }) as unknown as RouteLocationNormalized;
const elsewhere = route({}, "/directory");
const user = { id: "1", type: "user", username: "tester", email: "", avatar: "", roles: [] } as any;

describe("resolveUser", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    takeDeferredSignIn();
  });

  it("has the user in the store before a protected page is checked on first load", async () => {
    vi.spyOn(SecurityService, "getUser").mockResolvedValue(user);
    expect(await resolveUser(route({ requiresAuth: true }), START_LOCATION)).toBeUndefined();
    expect(useUserStore().isLoggedIn).toBe(true);
  });

  it("looks the user up once", async () => {
    const getUser = vi.spyOn(SecurityService, "getUser").mockRejectedValue({ response: { status: 403 } });
    await Promise.all([loadUser(), loadUser()]);
    await loadUser();
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it("opens the directory first when a signed-out visitor loads a protected page", async () => {
    vi.spyOn(SecurityService, "getUser").mockRejectedValue({ response: { status: 403 } });
    expect(await resolveUser(route({ requiresRole: ["ADMIN"] }, "/admin"), START_LOCATION)).toEqual({ path: "/directory" });
    expect(takeDeferredSignIn()).toBe("/admin");
    expect(takeDeferredSignIn()).toBeUndefined();
  });

  it("leaves later navigations to the guards", async () => {
    vi.spyOn(SecurityService, "getUser").mockRejectedValue({ response: { status: 403 } });
    expect(await resolveUser(route({ requiresAuth: true }), elsewhere)).toBeUndefined();
    expect(takeDeferredSignIn()).toBeUndefined();
  });

  it("does not redirect from a public page", async () => {
    vi.spyOn(SecurityService, "getUser").mockRejectedValue({ response: { status: 401 } });
    expect(await resolveUser(route({ public: true }), START_LOCATION)).toBeUndefined();
  });

  it("sends a rejected account to the unauthorised page", async () => {
    vi.spyOn(SecurityService, "getUser").mockRejectedValue({ response: { status: 401 } });
    expect(await resolveUser(route({ requiresAuth: true }), START_LOCATION)).toEqual({ name: "UserUnauthorised" });
  });
});
