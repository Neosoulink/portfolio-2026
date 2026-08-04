import { filter, fromEvent, map } from "rxjs";
import { Lifecycle, scoped } from "tsyringe";

@scoped(Lifecycle.ContainerScoped)
export class DebugController {
	public readonly message$ = fromEvent<
		MessageEvent<{ type: string; value: unknown }>
	>(self, "message").pipe(
		filter((event) => !!event.data?.type?.startsWith?.("$tweakpane-")),
		map((event) => ({
			...event.data,
			type: event.data.type.replace("$tweakpane-", ""),
		})),
	);

	constructor() {}
}
