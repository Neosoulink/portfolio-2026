import { Module } from "@quick-threejs/reactive";
import { Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { PhysicsController } from "./physics.controller";
import { PhysicsService } from "./physics.service";

@scoped(Lifecycle.ContainerScoped)
export class PhysicsModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(PhysicsController) private readonly _controller: PhysicsController,
		@inject(PhysicsService) private readonly _service: PhysicsService,
	) {}

	init(): void {
		// The world bootstraps itself in the service constructor; nothing to do
		// here yet beyond keeping the module lifecycle consistent.
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
		this._service.dispose();
	}
}
