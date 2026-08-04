import { normalizeRoute, Route, ROUTES } from "@/constants/routes.constant";
import { BehaviorSubject, distinctUntilChanged, Observable } from "rxjs";
import { Lifecycle, scoped } from "tsyringe";

/**
 * Holds the current route and exposes it as a stream the rest of the
 * experience reacts to. Navigation requests are posted back to the main thread
 * (which owns `history`) to keep the worker and the URL bar in sync.
 */
@scoped(Lifecycle.ContainerScoped)
export class UrlService {
	private readonly _route$ = new BehaviorSubject<Route>(ROUTES.HOME);

	/** Current route as a distinct stream (starts with the initial route). */
	get route$(): Observable<Route> {
		return this._route$.pipe(distinctUntilChanged());
	}

	getRoute(): Route {
		return this._route$.getValue();
	}

	/** Update the current route from a raw pathname (called by the controller). */
	setRoute(pathname: string): void {
		this._route$.next(normalizeRoute(pathname));
	}

	/** Ask the main thread to change the URL (used by in-scene navigation). */
	navigate(pathname: string): void {
		self.postMessage({ type: "$navigate", value: pathname });
	}
}
