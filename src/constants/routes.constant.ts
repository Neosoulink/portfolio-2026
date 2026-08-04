/** Application routes that drive camera framing and scene state. */
export const ROUTES = {
	HOME: "/",
	PROJECTS: "/projects",
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

/** Normalize a raw pathname to a known {@link Route}, defaulting to HOME. */
export function normalizeRoute(pathname: string): Route {
	return pathname.startsWith(ROUTES.PROJECTS) ? ROUTES.PROJECTS : ROUTES.HOME;
}
