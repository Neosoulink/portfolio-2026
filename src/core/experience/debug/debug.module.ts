import { Module } from "@quick-threejs/reactive";
import { Subscription } from "rxjs";
import { inject, singleton } from "tsyringe";

import { DebugController } from "./debug.controller";
import { DebugService } from "./debug.service";

@singleton()
export class DebugModule implements Module {
	private readonly _subscriptions: (Subscription | undefined)[] = [];

	constructor(
		@inject(DebugService) private readonly _service: DebugService,
		@inject(DebugController) private readonly _controller: DebugController,
	) {
		this._subscriptions.push(
			this._controller.message$.subscribe(
				this._service.handleDebugChange.bind(this._service),
			),
			this._service.app
				.getBeforeStep$()
				.subscribe(this._service.update.bind(this._service)),
		);
	}

	async init() {
		this._service.setupInspector();
		await this._service.setupPhysicsLines();
		this._service.handleDebugEnabledChange(this._service.enabled);

		// In dev, start in orbit mode so the camera can be inspected freely.
		this._service.enableOrbitMode(import.meta.env.DEV);
	}

	dispose() {
		this._subscriptions.forEach((sub) => sub?.unsubscribe());
	}
}
