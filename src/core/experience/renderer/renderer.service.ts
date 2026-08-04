import { AppModule } from "@quick-threejs/reactive/worker";
import { ACESFilmicToneMapping } from "three";
import { inject, Lifecycle, scoped } from "tsyringe";

@scoped(Lifecycle.ContainerScoped)
export class RendererService {
	constructor(@inject(AppModule) private readonly _app: AppModule) {}

	reset() {
		const renderer = this._app.renderer.instance();

		if (!renderer)
			throw new Error(
				"Renderer Service: @quic-threejs renderer not accessible.",
			);

		renderer.shadowMap.enabled = true;
		renderer.toneMapping = ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.0;
	}
}
