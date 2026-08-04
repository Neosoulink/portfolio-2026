import { Route, ROUTES } from "@/constants/routes.constant";
import { AppModule } from "@quick-threejs/reactive/worker";
import { PerspectiveCamera, Vector2, Vector3 } from "three";
import { inject, Lifecycle, scoped } from "tsyringe";

interface Framing {
	px: number;
	py: number;
	pz: number;
	tx: number;
	ty: number;
	tz: number;
}

/** Per-route camera framing: where it sits (p*) and what it looks at (t*). */
const FRAMINGS: Record<Route, Framing> = {
	[ROUTES.HOME]: { px: 0, py: 2.5, pz: 6.5, tx: 0, ty: 2.5, tz: 0 },
	[ROUTES.PROJECTS]: { px: 2.6, py: 2.2, pz: 3.6, tx: 2, ty: 1.4, tz: 0.5 },
};

/** Default field of view (degrees). */
const FOV_HOME = 50;
/** Seconds taken to glide between framings on a route change. */
const MOVE_DURATION = 1.2;
/** Seconds for the cinematic entrance (settles as the character starts moving). */
const INTRO_DURATION = 2.5;
/** How far back on Z the intro starts before dollying in. */
const BACK_Z = 7;

/** Max world-space camera drift from the cursor parallax. */
const PARALLAX_AMOUNT = 0.4;
/** Per-frame lerp factor for easing the parallax toward the cursor. */
const PARALLAX_SMOOTH = 0.08;

// Framed height held constant during the dolly zoom (Vertigo) so the subject
// keeps its on-screen size while the FOV changes with distance.
const D_HOME = Math.hypot(
	FRAMINGS[ROUTES.HOME].px - FRAMINGS[ROUTES.HOME].tx,
	FRAMINGS[ROUTES.HOME].py - FRAMINGS[ROUTES.HOME].ty,
	FRAMINGS[ROUTES.HOME].pz - FRAMINGS[ROUTES.HOME].tz,
);
const FRAMED_HEIGHT = 2 * D_HOME * Math.tan((FOV_HOME * Math.PI) / 360);

/**
 * Owns camera framing and moves. On load it plays a cinematic entrance — the
 * camera starts further back on Z and dollies into the home framing while the
 * FOV widens (Vertigo effect), keeping the subject the same on-screen size.
 * Route changes reuse the same interpolation without the FOV effect.
 */
@scoped(Lifecycle.ContainerScoped)
export class CameraService {
	private readonly _state: Framing = { ...FRAMINGS[ROUTES.HOME] };
	private _from: Framing = { ...FRAMINGS[ROUTES.HOME] };
	private _to: Framing = { ...FRAMINGS[ROUTES.HOME] };
	private _elapsed = 0;
	private _duration = MOVE_DURATION;
	private _moving = false;
	private _introActive = false;

	private readonly _parallax = new Vector2();
	private readonly _parallaxTarget = new Vector2();
	private _parallaxEnabled = true;

	constructor(@inject(AppModule) private readonly _app: AppModule) {}

	/** Set the cursor (NDC) the camera parallaxes toward (same side as cursor). */
	setPointer(cursor: Vector2): void {
		this._parallaxTarget.set(
			-cursor.x * PARALLAX_AMOUNT,
			-cursor.y * PARALLAX_AMOUNT,
		);
	}

	/** Enable/disable the cursor parallax (off lets debug orbit take over). */
	setParallaxEnabled(enabled: boolean): void {
		this._parallaxEnabled = enabled;
		if (!enabled) {
			this._parallax.set(0, 0);
			this._parallaxTarget.set(0, 0);
		}
	}

	/** Configure the camera and start the cinematic entrance. */
	setup(): void {
		const camera = this._app.camera.instance();

		camera?.position.set(0, 4, 10);
		console.log(camera?.position);


		if (!(camera instanceof PerspectiveCamera))
			throw new Error("Camera Service: perspective camera not accessible.");

		camera.fov = FOV_HOME;
		camera.far = 100;
		camera.updateProjectionMatrix();

		this._app.getBeforeStep$().subscribe(({ delta }) => this._step(delta));
		this.playIntro();
	}

	/** Play the entrance: start further back on Z, then dolly into home. */
	playIntro(): void {
		const home = FRAMINGS[ROUTES.HOME];

		const start: Framing = {
			px: home.px,
			py: home.py,
			pz: home.pz + BACK_Z,
			tx: home.tx,
			ty: home.ty,
			tz: home.tz,
		};

		this._from = start;
		this._to = { ...home };
		Object.assign(this._state, start);
		this._elapsed = 0;
		this._duration = INTRO_DURATION;
		this._introActive = true;
		this._moving = true;
		this._apply();
	}

	/** Smoothly move the camera to a route's framing. */
	frameRoute(route: Route): void {
		this._endIntro();
		this._from = { ...this._state };
		this._to = { ...(FRAMINGS[route] ?? FRAMINGS[ROUTES.HOME]) };
		this._elapsed = 0;
		this._duration = MOVE_DURATION;
		this._moving = true;
	}

	/** Re-apply the home framing instantly (debug "Camera → Reset"). */
	reset(): void {
		this._moving = false;
		this._introActive = false;
		Object.assign(this._state, FRAMINGS[ROUTES.HOME]);
		this._apply();
		this._setFov(FOV_HOME);
	}

	private _step(delta: number): void {
		if (this._moving) {
			this._elapsed += delta;
			const t = Math.min(this._elapsed / this._duration, 1);
			const eased = t * t * (3 - 2 * t); // smoothstep

			(Object.keys(this._state) as (keyof Framing)[]).forEach((key) => {
				this._state[key] =
					this._from[key] + (this._to[key] - this._from[key]) * eased;
			});

			if (t >= 1) {
				this._moving = false;
				this._endIntro();
			}
		}

		if (this._parallaxEnabled)
			this._parallax.lerp(this._parallaxTarget, PARALLAX_SMOOTH);

		// Apply while transitioning or whenever parallax owns the camera; when
		// idle with parallax off, leave the camera to the debug orbit controls.
		if (this._moving || this._parallaxEnabled) this._apply();
	}

	/** Clear the intro flag and restore the default FOV (once). */
	private _endIntro(): void {
		if (!this._introActive) return;
		this._introActive = false;
		this._setFov(FOV_HOME);
	}

	private _setFov(fov: number): void {
		const camera = this._app.camera.instance();
		if (camera instanceof PerspectiveCamera) {
			camera.fov = fov;
			camera.updateProjectionMatrix();
		}
	}

	private _apply(): void {
		const camera = this._app.camera.instance();
		if (!camera) return;

		const { px, py, pz, tx, ty, tz } = this._state;
		// Cursor parallax nudges the position (active throughout, intro included);
		// the look-at target is untouched so the subject stays put.
		const cx = px + this._parallax.x;
		const cy = py + this._parallax.y;
		camera.position.set(cx, cy, pz);
		camera.lookAt(tx, ty, tz);

		// Dolly zoom: derive FOV from the live distance so the subject stays size.
		if (this._introActive && camera instanceof PerspectiveCamera) {
			const d = Math.hypot(cx - tx, cy - ty, pz - tz);
			camera.fov = (2 * Math.atan(FRAMED_HEIGHT / (2 * d)) * 180) / Math.PI;
			camera.updateProjectionMatrix();
		}
	}

	/** Current look-at point (used by the debug orbit controls as their pivot). */
	getLookAt(): Vector3 {
		return new Vector3(this._state.tx, this._state.ty, this._state.tz);
	}
}
