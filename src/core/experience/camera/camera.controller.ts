import { AppModule } from "@quick-threejs/reactive/worker";
import { EMPTY, map, Observable } from "rxjs";
import { Vector2 } from "three";
import { inject, Lifecycle, scoped } from "tsyringe";

/**
 * Reactivity surface for the camera. Maps the proxied pointer-move events into
 * normalized device coordinates the service uses for the cursor parallax.
 */
@scoped(Lifecycle.ContainerScoped)
export class CameraController {
	constructor(@inject(AppModule) private readonly _app: AppModule) {}

	/** Pointer position in normalized device coordinates [-1, 1] (y up). */
	get pointermove$(): Observable<Vector2> {
		const pointer$ = this._app.pointermove$?.();
		if (!pointer$) return EMPTY;

		// `clientX/Y` are CSS pixels, so normalize against the CSS window size
		// (`width/height` are the device-pixel canvas buffer — off by DPR).
		return pointer$.pipe(
			map(
				(event) =>
					new Vector2(
						(event.clientX / event.windowWidth) * 2 - 1,
						-(event.clientY / event.windowHeight) * 2 + 1,
					),
			),
		);
	}
}
