import fontUrl from "@/assets/fonts/helvetiker_regular.typeface.json?url";
import { AppModule } from "@quick-threejs/reactive/worker";
import {
	BoxGeometry,
	Camera,
	ConeGeometry,
	Group,
	Mesh,
	MeshStandardMaterial,
	Raycaster,
	Scene,
	TextureLoader,
	Vector2,
} from "three";
import {
	Font,
	FontLoader,
	TextGeometry,
} from "three/examples/jsm/Addons.js";
import { inject, Lifecycle, scoped } from "tsyringe";

import { PhysicsService } from "../physics/physics.service";

interface Project {
	name: string;
	/** Fallback panel color, used until a thumbnail is provided. */
	color: number;
	thumbnail?: string;
}

const PROJECTS: Project[] = [
	{ name: "Aurora", color: 0x5b8cff },
	{ name: "Nimbus", color: 0xff7a59 },
	{ name: "Helios", color: 0x4fd6a0 },
];

/** Pedestal placement; the board cluster shares its x/z and Y rotation. */
const PEDESTAL = {
	x: 2,
	z: 0.5,
	rotationY: -Math.PI / 6,
};

/** Height of the board/text cluster above the floor. */
const BOARD_HEIGHT = 2.1;

/**
 * The projects showoff pedestal: a static box topped by a board (thumbnail or
 * fallback colour), floating 3D text labelling the current project, and left/
 * right arrows to cycle through projects via pointer picking.
 */
@scoped(Lifecycle.ContainerScoped)
export class ProjectsService {
	private readonly _scene: Scene;
	private readonly _raycaster = new Raycaster();
	private readonly _textureLoader = new TextureLoader();

	private _display?: Group;
	private _board?: Mesh;
	private _textMesh?: Mesh;
	private _leftArrow?: Mesh;
	private _rightArrow?: Mesh;
	private _font?: Font;
	private _index = 0;

	constructor(
		@inject(AppModule) private readonly _app: AppModule,
		@inject(PhysicsService) private readonly _physics: PhysicsService,
	) {
		this._scene = this._app.world.scene();
	}

	async init(): Promise<void> {
		const physics = await this._physics.ready();

		this._buildPedestal(physics);
		this._buildDisplay();
		this._font = await new FontLoader().loadAsync(fontUrl);

		this._setProject(0);

		// Gentle float for the whole board/text/arrows cluster.
		this._app.getBeforeStep$().subscribe(() => {
			if (this._display)
				this._display.position.y =
					BOARD_HEIGHT + Math.sin(Date.now() * 0.001) * 0.06;
		});
	}

	/** Cycle to the previous / next project. */
	prev(): void {
		this._setProject(this._index - 1);
	}

	next(): void {
		this._setProject(this._index + 1);
	}

	/** Raycast a normalized pointer against the arrows and navigate on a hit. */
	handlePointer(ndc: Vector2): void {
		const camera = this._app.camera.instance() as Camera | undefined;
		if (!camera || !this._leftArrow || !this._rightArrow) return;

		this._raycaster.setFromCamera(ndc, camera);
		const hit = this._raycaster.intersectObjects(
			[this._leftArrow, this._rightArrow],
			false,
		)[0];
		if (!hit) return;

		if (hit.object === this._leftArrow) this.prev();
		else if (hit.object === this._rightArrow) this.next();
	}

	private _buildPedestal(physics: Awaited<ReturnType<PhysicsService["ready"]>>): void {
		const pedestal = new Mesh(
			new BoxGeometry(1.2, 1.2, 1.2),
			new MeshStandardMaterial({ color: 0xeeeeee }),
		);
		pedestal.position.set(PEDESTAL.x, 0.6, PEDESTAL.z);
		pedestal.rotation.y = PEDESTAL.rotationY;
		pedestal.castShadow = true;
		pedestal.receiveShadow = true;
		physics.addToWorld(pedestal, 0, 0.1);
		this._scene.add(pedestal);
	}

	/**
	 * Board, label, and arrows live in one group positioned above the pedestal
	 * and rotated to match it, so the whole display faces the same direction.
	 * Children use local coordinates relative to the group's centre.
	 */
	private _buildDisplay(): void {
		const display = new Group();
		display.position.set(PEDESTAL.x, BOARD_HEIGHT, PEDESTAL.z);
		display.rotation.y = PEDESTAL.rotationY;
		this._scene.add(display);
		this._display = display;

		const board = new Mesh(
			new BoxGeometry(1.6, 1.0, 0.08),
			new MeshStandardMaterial({ color: 0xffffff }),
		);
		board.castShadow = true;
		board.receiveShadow = true;
		display.add(board);
		this._board = board;

		const arrowMaterial = new MeshStandardMaterial({
			color: 0xffffff,
			emissive: 0x5b8cff,
			emissiveIntensity: 0.6,
		});

		// Cones point +Y by default; rotate to point left / right (board width).
		const leftArrow = new Mesh(new ConeGeometry(0.13, 0.34, 4), arrowMaterial);
		leftArrow.position.set(-1.15, 0, 0);
		leftArrow.rotation.z = Math.PI / 2;
		leftArrow.castShadow = true;
		display.add(leftArrow);
		this._leftArrow = leftArrow;

		const rightArrow = new Mesh(new ConeGeometry(0.13, 0.34, 4), arrowMaterial);
		rightArrow.position.set(1.15, 0, 0);
		rightArrow.rotation.z = -Math.PI / 2;
		rightArrow.castShadow = true;
		display.add(rightArrow);
		this._rightArrow = rightArrow;
	}

	private _setProject(index: number): void {
		const count = PROJECTS.length;
		this._index = ((index % count) + count) % count;
		const project = PROJECTS[this._index];
		if (!project || !this._board) return;

		const material = this._board.material as MeshStandardMaterial;
		if (project.thumbnail) {
			material.map = this._textureLoader.load(project.thumbnail);
			material.color.set(0xffffff);
		} else {
			material.map = null;
			material.color.set(project.color);
		}
		material.needsUpdate = true;

		this._rebuildText(project.name);
	}

	private _rebuildText(label: string): void {
		if (!this._font || !this._display) return;

		if (this._textMesh) {
			this._display.remove(this._textMesh);
			this._textMesh.geometry.dispose();
		}

		const geometry = new TextGeometry(label, {
			font: this._font,
			size: 0.22,
			depth: 0.05,
			curveSegments: 4,
		});
		geometry.computeBoundingBox();
		const width = geometry.boundingBox
			? geometry.boundingBox.max.x - geometry.boundingBox.min.x
			: 0;
		geometry.translate(-width / 2, 0, 0);

		const textMesh = new Mesh(
			geometry,
			new MeshStandardMaterial({
				color: 0xffffff,
				emissive: 0xffffff,
				emissiveIntensity: 0.25,
			}),
		);
		// Local position within the display group (sits above the board).
		textMesh.position.set(0, 0.85, 0);
		textMesh.castShadow = true;
		this._display.add(textMesh);
		this._textMesh = textMesh;
	}
}
