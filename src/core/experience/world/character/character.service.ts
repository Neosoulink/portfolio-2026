import { PhysicsProperties } from "@nmnsl/three-rapier.js";
import { AppModule } from "@quick-threejs/reactive/worker";
import { Subscription } from "rxjs";
import {
	AnimationAction,
	AnimationMixer,
	LoopOnce,
	Mesh,
	Object3D,
	Quaternion,
	Scene,
	Vector3,
} from "three";
import { GLTF } from "three/examples/jsm/Addons.js";
import { inject, Lifecycle, scoped } from "tsyringe";

import { CharacterController } from "./character.controller";
import { PhysicsService } from "../physics/physics.service";

/**
 * Intro ("starter") clips played once on load. Only one for now; a random one
 * is picked each load so later additions vary the entrance.
 */
const STARTER_ANIMATIONS = ["mixamo.com"];
const IDLE_ANIMATION = "idle";

/** How long the character holds the starter's first frame before it plays. */
const STARTER_DELAY_MS = 2500;
/** Crossfade duration (seconds) from the starter clip into idle. */
const CROSSFADE_DURATION = 0.5;
/** Seconds for the ragdoll parts to glide back into the idle pose. */
const REASSEMBLE_DURATION = 0.9;
/** Delay between enabling physics on each successive part, in ms. */
const RAGDOLL_STAGGER_MS = 35;

/**
 * Loads the character and runs its animation flow:
 *   first frame of a random starter clip → (after a delay) play it →
 *   crossfade into the looping idle.
 *
 * Physics bodies are created up front but kept disabled (and meshes flagged
 * `ignorePhysics`) so the animation drives the pose. {@link activatePhysics}
 * hands control to physics (wired to routing in a later phase).
 */
@scoped(Lifecycle.ContainerScoped)
export class CharacterService {
	private readonly _scene: Scene;
	private readonly _loadedResources: Record<string, any>;

	private _group?: Object3D;
	private _mixer?: AnimationMixer;
	private _idleAction?: AnimationAction;
	private _starterAction?: AnimationAction;
	private _animationSub?: Subscription;
	private _reassembleSub?: Subscription;
	private readonly _ragdollTimeouts: ReturnType<typeof setTimeout>[] = [];
	private readonly _physicalBodies: {
		mesh: Mesh;
		props: PhysicsProperties[];
		origin: { position: Vector3; quaternion: Quaternion };
	}[] = [];
	private _physicsActive = false;

	constructor(
		@inject(AppModule) private readonly _app: AppModule,
		@inject(PhysicsService) private readonly _physics: PhysicsService,
		@inject(CharacterController)
		private readonly _controller: CharacterController,
	) {
		this._scene = this._app.world.scene();
		this._loadedResources = this._app.loader.getLoadedResources();
	}

	async init(): Promise<void> {
		const character = this._loadedResources?.["character"] as GLTF | undefined;
		const group = character?.scene;
		if (!character || !group) return;

		this._group = group;
		group.position.set(-0.8, 0, -0.8);
		group.scale.multiplyScalar(0.5);
		this._scene.add(group);

		group.traverseVisible((child) => {
			if (child instanceof Mesh) {
				child.castShadow = true;
				child.receiveShadow = true;
			}
		});

		this._setupAnimations(character, group);
		await this._setupGatedPhysics(group);
	}

	/** Build the starter → idle animation flow. */
	private _setupAnimations(character: GLTF, group: Object3D): void {
		const mixer = new AnimationMixer(group);
		this._mixer = mixer;

		const idleClip = character.animations.find(
			(clip) => clip.name === IDLE_ANIMATION,
		);
		this._idleAction = idleClip ? mixer.clipAction(idleClip) : undefined;

		const starterName =
			STARTER_ANIMATIONS[Math.floor(Math.random() * STARTER_ANIMATIONS.length)];
		const starterClip = character.animations.find(
			(clip) => clip.name === starterName,
		);

		this._startAnimationLoop();

		if (!starterClip) {
			// No intro available — just loop idle and treat the intro as done.
			this._idleAction?.play();
			this._controller.emitIntroComplete();
			return;
		}

		const starterAction = mixer.clipAction(starterClip);
		starterAction.setLoop(LoopOnce, 1);
		starterAction.clampWhenFinished = true;
		this._starterAction = starterAction;

		// Hold the first frame, then play after a short delay.
		starterAction.play();
		starterAction.paused = true;
		starterAction.time = 0;
		mixer.update(0);

		mixer.addEventListener("finished", (event) => {
			if ((event as { action: AnimationAction }).action !== starterAction)
				return;

			this._fadeToIdle(starterAction);
			this._controller.emitIntroComplete();
		});

		setTimeout(() => {
			starterAction.paused = false;
		}, STARTER_DELAY_MS);
	}

	/** (Re)subscribe the mixer to the step loop so animation advances. */
	private _startAnimationLoop(): void {
		this._animationSub?.unsubscribe();
		this._animationSub = this._app
			.getBeforeStep$()
			.subscribe(({ delta }) => this._mixer?.update(delta));
	}

	/** Smoothly blend from the finished starter clip into looping idle. */
	private _fadeToIdle(starterAction: AnimationAction): void {
		if (!this._idleAction) return;

		this._idleAction.reset();
		this._idleAction.play();
		starterAction.crossFadeTo(this._idleAction, CROSSFADE_DURATION, false);
	}

	/**
	 * Create a disabled physics body per character mesh and flag the meshes so
	 * the physics step ignores them — the animation keeps full control until
	 * {@link activatePhysics} is called.
	 */
	private async _setupGatedPhysics(group: Object3D): Promise<void> {
		const physics = await this._physics.ready();

		group.traverseVisible((child) => {
			if (!(child instanceof Mesh)) return;

			child.userData.ignorePhysics = true;
			const props = physics.addToWorld(child, 1, 0.1);
			const list = Array.isArray(props) ? props : props ? [props] : [];

			list.forEach((prop) => prop.rigidBody.setEnabled(false));
			this._physicalBodies.push({
				mesh: child,
				props: list,
				origin: {
					position: child.position.clone(),
					quaternion: child.quaternion.clone(),
				},
			});
		});
	}

	/**
	 * Stop the animation and let physics take over. Parts are released one after
	 * another on a short stagger (rather than all at once), which gives a more
	 * natural progressive collapse.
	 */
	activatePhysics(): void {
		if (this._physicsActive) return;
		this._physicsActive = true;

		// Cancel an in-progress reassembly (re-entering /projects mid-return).
		this._reassembleSub?.unsubscribe();
		this._reassembleSub = undefined;
		this._clearRagdollTimeouts();

		this._animationSub?.unsubscribe();
		this._starterAction?.stop();
		this._idleAction?.stop();

		this._physicalBodies.forEach(({ mesh, props }, index) => {
			const timeout = setTimeout(() => {
				const position = mesh.getWorldPosition(new Vector3());
				const quaternion = mesh.getWorldQuaternion(new Quaternion());

				props.forEach((prop) => {
					prop.rigidBody.setEnabled(true);
					prop.rigidBody.setTranslation(
						{ x: position.x, y: position.y, z: position.z },
						true,
					);
					prop.rigidBody.setRotation(
						{
							x: quaternion.x,
							y: quaternion.y,
							z: quaternion.z,
							w: quaternion.w,
						},
						true,
					);
				});
				mesh.userData.ignorePhysics = false;
			}, RAGDOLL_STAGGER_MS * index);

			this._ragdollTimeouts.push(timeout);
		});
	}

	private _clearRagdollTimeouts(): void {
		this._ragdollTimeouts.forEach((id) => clearTimeout(id));
		this._ragdollTimeouts.length = 0;
	}

	/**
	 * Reverse {@link activatePhysics} gracefully: freeze the bodies, pose the
	 * skeleton at the idle animation's first frame, then glide each part from
	 * where physics left it back into that pose. Once every part has arrived,
	 * the idle animation starts playing.
	 */
	deactivatePhysics(): void {
		if (!this._physicsActive) return;
		this._physicsActive = false;

		// Stop any parts still waiting to be released into the ragdoll.
		this._clearRagdollTimeouts();

		// Freeze the bodies and capture each part's current (scattered) pose.
		const targets = this._physicalBodies.map(({ mesh, props, origin }) => {
			props.forEach((prop) => prop.rigidBody.setEnabled(false));
			mesh.userData.ignorePhysics = true;
			return {
				mesh,
				start: {
					position: mesh.position.clone(),
					quaternion: mesh.quaternion.clone(),
				},
				origin,
			};
		});

		// Hold the skeleton on the idle animation's first frame so the parts
		// reassemble into exactly the pose the animation will start from.
		this._idleAction?.reset();
		this._idleAction?.play();
		if (this._idleAction) this._idleAction.paused = true;
		this._mixer?.update(0);

		// Glide each part back into place, then start the idle animation.
		let elapsed = 0;
		this._reassembleSub?.unsubscribe();
		this._reassembleSub = this._app.getBeforeStep$().subscribe(({ delta }) => {
			elapsed += delta;
			const t = Math.min(elapsed / REASSEMBLE_DURATION, 1);
			const eased = t * t * (3 - 2 * t); // smoothstep

			targets.forEach(({ mesh, start, origin }) => {
				mesh.position.lerpVectors(start.position, origin.position, eased);
				mesh.quaternion.copy(start.quaternion).slerp(origin.quaternion, eased);
			});

			if (t < 1) return;

			this._reassembleSub?.unsubscribe();
			this._reassembleSub = undefined;
			if (this._idleAction) this._idleAction.paused = false;
			this._startAnimationLoop();
		});
	}
}
