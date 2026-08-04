import { Module } from "@quick-threejs/reactive";
import { Observable, Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { CharacterController } from "./character.controller";
import { CharacterService } from "./character.service";

@scoped(Lifecycle.ContainerScoped)
export class CharacterModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(CharacterController)
		private readonly _controller: CharacterController,
		@inject(CharacterService) private readonly _service: CharacterService,
	) {}

	init(): Promise<void> {
		return this._service.init();
	}

	/** Emits once when the intro animation completes. */
	get introComplete$(): Observable<void> {
		return this._controller.introComplete$;
	}

	/** Stop the animation and hand the character over to physics. */
	activatePhysics(): void {
		this._service.activatePhysics();
	}

	/** Restore the character from physics back to the looping idle animation. */
	deactivatePhysics(): void {
		this._service.deactivatePhysics();
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
	}
}
