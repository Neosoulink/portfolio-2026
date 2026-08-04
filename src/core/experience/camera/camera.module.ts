import { Route } from "@/constants/routes.constant";
import { Module } from "@quick-threejs/reactive";
import { Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { CameraController } from "./camera.controller";
import { CameraService } from "./camera.service";

@scoped(Lifecycle.ContainerScoped)
export class CameraModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(CameraController) private readonly _controller: CameraController,
		@inject(CameraService) private readonly _service: CameraService,
	) {}

	init(): void {
		this._service.setup();

		this._subscriptions.push(
			this._controller.pointermove$.subscribe((cursor) =>
				this._service.setPointer(cursor),
			),
		);
	}

	/** Glide the camera to the given route's framing. */
	frameRoute(route: Route): void {
		this._service.frameRoute(route);
	}

	/** Replay the cinematic entrance. */
	playIntro(): void {
		this._service.playIntro();
	}

	/** Enable/disable the cursor parallax. */
	setParallaxEnabled(enabled: boolean): void {
		this._service.setParallaxEnabled(enabled);
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
	}
}
