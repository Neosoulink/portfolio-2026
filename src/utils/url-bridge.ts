/**
 * Main-thread ↔ worker URL bridge.
 *
 * The 3D app runs in a Web Worker, which has no access to `history`/`popstate`.
 * This forwards the page's current route into the worker (as `$url-route`
 * messages) and handles `$navigate` requests coming back from in-scene
 * navigation by driving `history.pushState`.
 */
interface BridgeWorker {
	postMessage(message: unknown): void;
	addEventListener(
		type: "message",
		listener: (event: MessageEvent) => void,
	): void;
}

export function setupUrlBridge(worker?: BridgeWorker): void {
	if (!worker) return;

	const postRoute = () =>
		worker.postMessage({
			type: "$url-route",
			value: window.location.pathname,
		});

	worker.addEventListener("message", (event: MessageEvent) => {
		const data = event?.data as { type?: string; value?: unknown } | undefined;
		if (!data?.type) return;

		// The worker announces it is listening — (re)send the current route so
		// deep links resolve even though the worker boots after this script.
		if (data.type === "$url-ready") postRoute();

		// In-scene navigation (e.g. project arrows) asks us to change the URL.
		if (data.type === "$navigate" && typeof data.value === "string") {
			window.history.pushState({}, "", data.value);
			postRoute();
		}
	});

	window.addEventListener("popstate", postRoute);

	// Best-effort initial post (covers the case where the worker is already up).
	postRoute();
}
