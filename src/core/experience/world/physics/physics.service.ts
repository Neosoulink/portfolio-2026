import { Physics, RapierPhysics } from "@nmnsl/three-rapier.js";
import { AppModule } from "@quick-threejs/reactive/worker";
import { inject, Lifecycle, scoped } from "tsyringe";

/**
 * Owns the Rapier physics world: creates it, sets up the static floor, and
 * drives the per-frame `step`. The world is created up front so other modules
 * (character, projects, debug) can register bodies and read the world once
 * {@link ready} resolves.
 */
@scoped(Lifecycle.ContainerScoped)
export class PhysicsService {
	private _instance?: Physics;
	private readonly _ready: Promise<Physics>;

	constructor(@inject(AppModule) private readonly _app: AppModule) {
		this._ready = this._init();
	}

	private async _init(): Promise<Physics> {
		const physics = await RapierPhysics();
		this._instance = physics;

		this._setupFloor(physics);
		this._app.getBeforeStep$().subscribe(({ delta }) => physics.step(delta));

		return physics;
	}

	private _setupFloor(physics: Physics): void {
		const floorBodyDesc = physics.rapier.RigidBodyDesc.fixed();
		const floorBody = physics.world.createRigidBody(floorBodyDesc);
		floorBody.setTranslation({ x: 0, y: -0.5, z: 0 }, false);

		const floorColliderDesc = physics.rapier.ColliderDesc.cuboid(50, 0.5, 50);
		physics.world.createCollider(floorColliderDesc, floorBody);
	}

	/** Resolves with the {@link Physics} world once it is initialized. */
	ready(): Promise<Physics> {
		return this._ready;
	}

	get instance(): Physics | undefined {
		return this._instance;
	}

	dispose(): void {
		this._instance?.dispose();
	}
}
