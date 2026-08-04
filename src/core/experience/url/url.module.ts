import { Route } from "@/constants/routes.constant";
import { Module } from "@quick-threejs/reactive";
import { Observable, Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { UrlController } from "./url.controller";
import { UrlService } from "./url.service";

@scoped(Lifecycle.ContainerScoped)
export class UrlModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(UrlController) private readonly _controller: UrlController,
		@inject(UrlService) private readonly _service: UrlService,
	) {}

	init(): void {
		this._subscriptions.push(
			this._controller.route$.subscribe((pathname) =>
				this._service.setRoute(pathname),
			),
		);

		// Tell the main thread we are listening so it sends the current route.
		self.postMessage({ type: "$url-ready" });
	}

	/** Current route as a distinct stream. */
	get route$(): Observable<Route> {
		return this._service.route$;
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
	}
}
