/** Vitest stand-in for `virtual:pwa-register/react` (the real module only exists in Vite builds). */
export function useRegisterSW() {
  return {
    needRefresh: [false, () => {}] as const,
    offlineReady: [false, () => {}] as const,
    updateServiceWorker: async () => {},
  };
}
