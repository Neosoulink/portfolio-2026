import { Module } from "@quick-threejs/reactive";
import { Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { RendererController } from "./renderer.controller";
import { RendererService } from "./renderer.service";

@scoped(Lifecycle.ContainerScoped)
export class RendererModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(RendererController)
		private readonly _controller: RendererController,
		@inject(RendererService) private readonly _service: RendererService,
	) {}

	init(): void {
		this._subscriptions.push();
		this._service.reset();
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
	}
}
