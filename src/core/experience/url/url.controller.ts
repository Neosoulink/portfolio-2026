import { filter, fromEvent, map } from "rxjs";
import { Lifecycle, scoped } from "tsyringe";

/**
 * Worker-side reactivity for routing. The 3D app runs in a Web Worker (no
 * `history`/`popstate`), so the main thread posts route changes as
 * `$url-route` messages — mirroring the tweakpane bridge in
 * {@link DebugController}. This exposes them as a stream the world consumes.
 */
@scoped(Lifecycle.ContainerScoped)
export class UrlController {
	public readonly route$ = fromEvent<MessageEvent<{ type: string; value: unknown }>>(
		self,
		"message",
	).pipe(
		filter((event) => event.data?.type === "$url-route"),
		map((event) => String(event.data.value ?? "/")),
	);

	constructor() {}
}
