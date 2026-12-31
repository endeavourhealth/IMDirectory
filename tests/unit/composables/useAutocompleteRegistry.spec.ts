import { describe, expect, it, vi } from "vitest";
import { useAutocompleteRegistry } from "@/composables/useAutocompleteRegistry";

function element(): HTMLElement {
  const root = document.createElement("div");
  root.appendChild(document.createElement("input"));
  document.body.appendChild(root);
  return root;
}

describe("useAutocompleteRegistry", () => {
  it("resets search bars registered through another caller", () => {
    const bar = element();
    const reset = vi.fn();
    useAutocompleteRegistry().registerAutocomplete({ element: bar, reset });

    useAutocompleteRegistry().handleFocusChange(document.createElement("button"));

    expect(reset).toHaveBeenCalledTimes(1);
    useAutocompleteRegistry().unregisterAutocomplete(bar);
  });

  it("leaves alone the search bar that holds the focus", () => {
    const focused = element();
    const other = element();
    const resetFocused = vi.fn();
    const resetOther = vi.fn();
    const registry = useAutocompleteRegistry();
    registry.registerAutocomplete({ element: focused, reset: resetFocused });
    registry.registerAutocomplete({ element: other, reset: resetOther });

    registry.handleFocusChange(focused.querySelector("input"));

    expect(resetFocused).not.toHaveBeenCalled();
    expect(resetOther).toHaveBeenCalledTimes(1);
    registry.unregisterAutocomplete(focused);
    registry.unregisterAutocomplete(other);
  });

  it("stops resetting a search bar once it is unregistered", () => {
    const bar = element();
    const reset = vi.fn();
    const registry = useAutocompleteRegistry();
    registry.registerAutocomplete({ element: bar, reset });
    registry.unregisterAutocomplete(bar);

    registry.handleFocusChange(document.createElement("button"));

    expect(reset).not.toHaveBeenCalled();
  });
});
