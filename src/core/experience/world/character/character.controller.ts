import { Observable, Subject } from "rxjs";
import { Lifecycle, scoped } from "tsyringe";

/**
 * Reactivity surface for the character. Exposes the intro-complete signal that
 * the camera waits on before moving, and the world controller merges upward.
 */
@scoped(Lifecycle.ContainerScoped)
export class CharacterController {
	private readonly _introComplete$ = new Subject<void>();

	/** Emits once when the starter (intro) animation has finished. */
	get introComplete$(): Observable<void> {
		return this._introComplete$.asObservable();
	}

	/** Called by the service when the intro animation completes. */
	emitIntroComplete(): void {
		this._introComplete$.next();
		this._introComplete$.complete();
	}
}
