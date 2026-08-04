import { Module } from "@quick-threejs/reactive";
import { Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { DecorController } from "./decor.controller";
import { DecorService } from "./decor.service";

@scoped(Lifecycle.ContainerScoped)
export class DecorModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(DecorController) private readonly _controller: DecorController,
		@inject(DecorService) private readonly _service: DecorService,
	) {}

	init(): void {
		this._service.init();
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
	}
}
