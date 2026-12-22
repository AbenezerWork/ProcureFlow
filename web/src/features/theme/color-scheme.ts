import { useSyncExternalStore } from "react";

// index.html applies the stored value before first paint and reads the same key.
const storageKey = "color-scheme";
const changeEvent = "procureflow:color-scheme";

export type ColorSchemePreference = "system" | "light" | "dark";

function toPreference(content: string | undefined): ColorSchemePreference {
  return content === "light" || content === "dark" ? content : "system";
}

function schemeMeta() {
  return document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
}

function applyPreference(preference: ColorSchemePreference) {
  const meta = schemeMeta();
  if (meta) {
    meta.content = preference === "system" ? "light dark" : preference;
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function setColorSchemePreference(preference: ColorSchemePreference) {
  try {
    if (preference === "system") {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, preference);
    }
  } catch {
    // Storage can be blocked; the choice still applies to this page view.
  }
  applyPreference(preference);
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) {
      applyPreference(toPreference(event.newValue ?? undefined));
    }
  }

  window.addEventListener(changeEvent, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useColorSchemePreference() {
  return useSyncExternalStore(subscribe, () => toPreference(schemeMeta()?.content));
}
