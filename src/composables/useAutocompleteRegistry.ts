type AutocompleteEntry = {
  element: HTMLElement;
  reset: () => void;
};

// One registry for the whole app: search bars register here and the view listening for focus changes resets them.
// (Created inside the composable, each caller had its own empty map, so a reset never reached a search bar.)
const autocompletes = new Map<HTMLElement, () => void>();

export function useAutocompleteRegistry() {
  function registerAutocomplete(entry: AutocompleteEntry) {
    autocompletes.set(entry.element, entry.reset);
  }

  function unregisterAutocomplete(element: HTMLElement) {
    autocompletes.delete(element);
  }

  /** Resets every registered search bar that does not contain the newly focused element */
  function handleFocusChange(newFocusedElement: HTMLElement | null) {
    for (const [element, resetFn] of autocompletes.entries()) {
      if (newFocusedElement && !element.contains(newFocusedElement)) {
        resetFn();
      }
    }
  }
  return {
    registerAutocomplete,
    unregisterAutocomplete,
    handleFocusChange
  };
}
