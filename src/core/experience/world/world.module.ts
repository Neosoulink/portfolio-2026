import { Module } from "@quick-threejs/reactive";
import { Observable, Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { CharacterModule } from "./character/character.module";
import { DecorModule } from "./decor/decor.module";
import { PhysicsModule } from "./physics/physics.module";
import { ProjectsModule } from "./projects/projects.module";
import { WorldController } from "./world.controller";
import { WorldService } from "./world.service";

@scoped(Lifecycle.ContainerScoped)
export class WorldModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(WorldController) private readonly _controller: WorldController,
		@inject(WorldService) private readonly _service: WorldService,
		@inject(PhysicsModule) private readonly _physics: PhysicsModule,
		@inject(CharacterModule) private readonly _character: CharacterModule,
		@inject(DecorModule) private readonly _decor: DecorModule,
		@inject(ProjectsModule) private readonly _projects: ProjectsModule,
	) {}

	async init(): Promise<void> {
		// Environment (lights/room) and physics first, then the feature meshes,
		// then the GI bake so every mesh contributes to the light probes.
		this._service.setupEnv();
		this._physics.init();

		await this._character.init();
		this._decor.init();
		await this._projects.init();

		await this._service.bake();
	}

	/** Character intro-complete signal, surfaced for the experience coordinator. */
	get introComplete$(): Observable<void> {
		return this._character.introComplete$;
	}

	/** Stop the character animation and let physics take over (ragdoll). */
	activateCharacterPhysics(): void {
		this._character.activatePhysics();
	}

	/** Restore the character from physics back to the idle animation. */
	deactivateCharacterPhysics(): void {
		this._character.deactivatePhysics();
	}

	dispose(): void {
		this._subscriptions.forEach((subscription) => subscription.unsubscribe());
		this._subscriptions.length = 0;

		this._projects.dispose();
		this._decor.dispose();
		this._character.dispose();
		this._physics.dispose();
	}
}
