import { useEffect, useState } from "react";
import { parseRoute, type AppRoute } from "../navigation/routes";

export type { AppRoute };

/** Subscribes to hash navigation and returns the parsed typed route. */
export function useHashRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onHashChange = (): void => {
      setRoute(parseRoute(window.location.hash));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return route;
}

export function navigateTo(hash: string): void {
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}
