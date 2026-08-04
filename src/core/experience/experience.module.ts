import { ROUTES } from "@/constants/routes.constant";
import { Module } from "@quick-threejs/reactive";
import { combineLatest, Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { CameraModule } from "./camera/camera.module";
import { ExperienceController } from "./experience.controller";
import { ExperienceService } from "./experience.service";
import { RendererModule } from "./renderer/renderer.module";
import { UrlModule } from "./url/url.module";
import { WorldModule } from "./world/world.module";
import { DebugModule } from "./debug/debug.module";

@scoped(Lifecycle.ContainerScoped)
export class ExperienceModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(ExperienceController)
		private readonly _controller: ExperienceController,
		@inject(ExperienceService) private readonly _service: ExperienceService,
		@inject(CameraModule) private readonly _camera: CameraModule,
		@inject(RendererModule) private readonly _renderer: RendererModule,
		@inject(WorldModule) private readonly _world: WorldModule,
		@inject(UrlModule) private readonly _url: UrlModule,
		@inject(DebugModule) private readonly _debug: DebugModule,
	) {}

	init(): void {
		this._camera.init();
		this._renderer.init();
		this._world.init();
		this._debug.init();
		this._url.init();

		// Coordinate routing: the camera move and the character's physics takeover
		// both wait until the intro animation has completed (combineLatest only
		// emits once both the route and the intro-complete signal are available).
		this._subscriptions.push(
			combineLatest([this._url.route$, this._world.introComplete$]).subscribe(
				([route]) => {
					this._camera.frameRoute(route);
					if (route === ROUTES.PROJECTS) this._world.activateCharacterPhysics();
					else this._world.deactivateCharacterPhysics();
				},
			),
		);
	}

	dispose(): void {
		this._subscriptions.forEach((subscription) => subscription.unsubscribe());
		this._subscriptions.length = 0;

		this._url.dispose();
		this._debug.dispose();
		this._world.dispose();
		this._renderer.dispose();
		this._camera.dispose();
	}
}
