import { Module } from "@quick-threejs/reactive";
import { Subscription } from "rxjs";
import { inject, Lifecycle, scoped } from "tsyringe";

import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";

@scoped(Lifecycle.ContainerScoped)
export class ProjectsModule implements Module {
	private readonly _subscriptions: Subscription[] = [];

	constructor(
		@inject(ProjectsController)
		private readonly _controller: ProjectsController,
		@inject(ProjectsService) private readonly _service: ProjectsService,
	) {}

	async init(): Promise<void> {
		await this._service.init();

		this._subscriptions.push(
			this._controller.pointerdown$.subscribe((ndc) =>
				this._service.handlePointer(ndc),
			),
		);
	}

	dispose(): void {
		this._subscriptions.forEach((sub) => sub.unsubscribe());
		this._subscriptions.length = 0;
	}
}
