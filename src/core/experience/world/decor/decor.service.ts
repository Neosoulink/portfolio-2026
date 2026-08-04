import { AppModule } from "@quick-threejs/reactive/worker";
import {
	Box3,
	BoxGeometry,
	CanvasTexture,
	FrontSide,
	InstancedMesh,
	Matrix4,
	Mesh,
	MeshStandardMaterial,
	PlaneGeometry,
	Quaternion,
	RepeatWrapping,
	Scene,
	Vector3,
} from "three";
import { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { inject, Lifecycle, scoped } from "tsyringe";

import { ReflectiveFloor } from "./reflective-floor";

const BOX_COUNT = 15;

/**
 * Spread of the box field. The room spans roughly x:[-6.9, 6.9], z:[-9.6, 5],
 * so the boxes fan out wide and sit well behind the character (z = -0.8),
 * leaving a clear gap rather than crowding it.
 */
const AREA = {
	minX: -4.5,
	maxX: 4.5,
	minZ: -8,
	maxZ: -3,
};

/** Fraction of boxes that float (and bob) instead of resting on the floor. */
const FLOAT_RATIO = 0.4;
/** How high a floating box is lifted off its resting height. */
const FLOAT_LIFT = { min: 0.1, max: 0.2 };
/** Vertical bob amplitude for floating boxes. */
const FLOAT_AMPLITUDE = 0.18;

/**
 * Wet reflective rock floor (arkon.digital technique). The plane is flat: the
 * rocky relief is faked by the normal map, and the roughness map masks the
 * mirror image — dark (smooth) areas reflect, bright raised rock stays matte.
 */
const FLOOR = {
	/** Fallback plane size when the room model (walls002) is missing. */
	size: 10,
	reflectionTextureSize: 1024,
	metalness: 1,
	/** World units covered by one rock-texture tile. */
	textureWorldSize: 15,
	offset: { x: 0, y: 0 },
	/** Rock texture rotation (radians, around the tile center). */
	rotation: -Math.PI,
	/** Real vertex relief on top of the normal-map illusion (the original site
	 * is fully flat — keep the scale subtle). Needs plane subdivisions. */
	segments: 256,
	displacementScale: 0.08,
	displacementBias: -0.01,
	/** Tint of the rough (stone) spots; mix 0 keeps them untinted. */
	rockColor: 0xffffff,
	rockColorMix: 0,
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Decorative geometry: the world-decors room model the character stands in,
 * plus a field of axis-aligned instanced boxes — some resting on the floor,
 * some floating and gently bobbing. All static (no physics).
 */
@scoped(Lifecycle.ContainerScoped)
export class DecorService {
	private readonly _scene: Scene;
	private readonly _loadedResources: Record<string, any>;
	private _boxMesh?: InstancedMesh;
	private _floor?: ReflectiveFloor;
	private _roomFloor?: Mesh;

	private readonly _floatingBoxes: {
		index: number;
		x: number;
		z: number;
		footprint: number;
		height: number;
		baseY: number;
		phase: number;
	}[] = [];

	// Reused while re-composing floating-box matrices each frame.
	private readonly _tmpMatrix = new Matrix4();
	private readonly _tmpPosition = new Vector3();
	private readonly _tmpScale = new Vector3();
	private readonly _tmpQuaternion = new Quaternion();

	constructor(@inject(AppModule) private readonly _app: AppModule) {
		this._scene = this._app.world.scene();
		this._loadedResources = this._app.loader.getLoadedResources();
	}

	init(): void {
		this._createRoom();
		this._createBoxes();
		this._createFloor();
	}

	/**
	 * @description The wet reflective rock floor.
	 */
	private _createFloor(): void {
		// The displacement map doubles as the roughness map (same trick as the
		// original): its contrast is far higher than the real roughness map, and
		// its dark crevices are exactly where the mirror should show through.
		const roughnessMap = new CanvasTexture(
			this._loadedResources?.["floorDisplacementImage"],
		);
		const normalMap = new CanvasTexture(
			this._loadedResources?.["floorNormalImage"],
		);

		// Take the room floor's (walls002) footprint and stand in for it — its
		// 6-vertex quad can't carry displacement, and `Reflector` expects its
		// own plane orientation anyway.
		let width = FLOOR.size;
		let depth = FLOOR.size;
		const center = new Vector3();
		if (this._roomFloor) {
			this._roomFloor.updateWorldMatrix(true, false);
			const bounds = new Box3().setFromObject(this._roomFloor);
			bounds.getCenter(center);
			center.y = bounds.max.y;
			width = bounds.max.x - bounds.min.x;
			depth = bounds.max.z - bounds.min.z;
			this._roomFloor.visible = false;
		}

		// A quarter-turn rotation maps the texture's u axis onto the plane's
		// depth (and vice versa) — swap the repeat so stones stay undistorted.
		const quarterTurn = Math.abs(Math.sin(FLOOR.rotation)) > 0.99;
		const repeatU = (quarterTurn ? depth : width) / FLOOR.textureWorldSize;
		const repeatV = (quarterTurn ? width : depth) / FLOOR.textureWorldSize;

		[roughnessMap, normalMap].forEach((map) => {
			map.wrapS = map.wrapT = RepeatWrapping;
			map.repeat.set(repeatU, repeatV);
			map.offset.set(FLOOR.offset.x, FLOOR.offset.y);
			map.center.set(0.5, 0.5);
			map.rotation = FLOOR.rotation;
		});

		const floor = new ReflectiveFloor(
			new PlaneGeometry(width, depth, FLOOR.segments, FLOOR.segments),
			{
				textureWidth: FLOOR.reflectionTextureSize,
				textureHeight: FLOOR.reflectionTextureSize,
				roughnessMap,
				normalMap,
				metalness: FLOOR.metalness,
				// Same grayscale map drives the reflection mask and the relief.
				displacementMap: roughnessMap,
				displacementScale: FLOOR.displacementScale,
				displacementBias: FLOOR.displacementBias,
				roughColor: FLOOR.rockColor,
				roughColorMix: FLOOR.rockColorMix,
			},
		);

		floor.receiveShadow = true;
		floor.rotateX(-Math.PI / 2);
		floor.position.set(center.x, center.y + 0.01, center.z);

		this._scene.add(floor);
		this._floor = floor;
	}

	/** The reflective floor (exposed for the debug panel). */
	get floor(): ReflectiveFloor | undefined {
		return this._floor;
	}

	/** The world-decors room (walls/floor) the rest of the scene sits inside. */
	private _createRoom(): void {
		const worldDecors = this._loadedResources?.["worldDecors"] as
			| GLTF
			| undefined;
		if (!worldDecors?.scene) return;

		const room = worldDecors.scene;
		room.position.set(0, 0, 0);
		room.scale.multiplyScalar(0.5);
		this._scene.add(room);

		room.traverseVisible((child) => {
			if (child instanceof Mesh) {
				child.receiveShadow = true;
				child.material.side = FrontSide;
			}

			// The room's floor quad — replaced by the reflective floor.
			if (child.name === "walls002" && child instanceof Mesh)
				this._roomFloor = child;
		});
	}

	/** Toggle the decor boxes (used by the debug panel). */
	setVisible(visible: boolean): void {
		if (this._boxMesh) this._boxMesh.visible = visible;
	}

	/**
	 * One instanced mesh of BOX_COUNT axis-aligned boxes (square footprint,
	 * random height). A subset floats above its resting height and bobs.
	 */
	private _createBoxes(): void {
		const mesh = new InstancedMesh(
			new BoxGeometry(1, 1, 1),
			new MeshStandardMaterial({ color: 0xa3a3a3 }),
			BOX_COUNT,
		);
		mesh.castShadow = true;
		mesh.receiveShadow = true;

		const matrix = new Matrix4();
		const position = new Vector3();
		const scale = new Vector3();
		const quaternion = new Quaternion(); // identity — no rotation

		for (let i = 0; i < BOX_COUNT; i++) {
			// Square footprint (X = Z); only the height varies.
			const footprint = rand(0.8, 1.3);
			const height = rand(0.6, 4);

			const x = rand(AREA.minX, AREA.maxX);
			const z = rand(AREA.minZ, AREA.maxZ);

			const floating = Math.random() < FLOAT_RATIO;
			const baseY = floating
				? height / 2 + rand(FLOAT_LIFT.min, FLOAT_LIFT.max)
				: height / 2; // sit flat on the floor

			position.set(x, baseY, z);
			scale.set(footprint, height, footprint);
			matrix.compose(position, quaternion, scale);
			mesh.setMatrixAt(i, matrix);

			if (floating)
				this._floatingBoxes.push({
					index: i,
					x,
					z,
					footprint,
					height,
					baseY,
					phase: rand(0, Math.PI * 2),
				});
		}

		mesh.instanceMatrix.needsUpdate = true;
		this._scene.add(mesh);
		this._boxMesh = mesh;

		if (this._floatingBoxes.length)
			this._app.getBeforeStep$().subscribe(() => this._updateFloatingBoxes());
	}

	/** Bob each floating box on a sine wave by re-composing its instance matrix. */
	private _updateFloatingBoxes(): void {
		if (!this._boxMesh) return;

		const t = Date.now() * 0.001;
		this._floatingBoxes.forEach((box) => {
			const y = box.baseY + Math.sin(t + box.phase) * FLOAT_AMPLITUDE;
			this._tmpPosition.set(box.x, y, box.z);
			this._tmpScale.set(box.footprint, box.height, box.footprint);
			this._tmpMatrix.compose(
				this._tmpPosition,
				this._tmpQuaternion,
				this._tmpScale,
			);
			this._boxMesh!.setMatrixAt(box.index, this._tmpMatrix);
		});

		this._boxMesh.instanceMatrix.needsUpdate = true;
	}
}
