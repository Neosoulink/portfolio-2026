import { AppModule } from "@quick-threejs/reactive/worker";
import {
	BufferAttribute,
	BufferGeometry,
	LineSegments,
	MeshBasicMaterial,
	Scene,
} from "three";

import { OrbitControls } from "three/examples/jsm/Addons.js";
import { inject, singleton } from "tsyringe";

import { CameraService } from "../camera/camera.service";
import { UrlService } from "../url/url.service";
import { WorldService } from "../world/world.service";
import { CharacterService } from "../world/character/character.service";
import { DecorService } from "../world/decor/decor.service";
import { PhysicsService } from "../world/physics/physics.service";
import { ProjectsService } from "../world/projects/projects.service";
import { RendererService } from "../renderer/renderer.service";
import { DEBUG_OPTIONS } from "@/constants/debug.constant";
import { AppRenderer } from "@quick-threejs/reactive";
import { Tab } from "three/examples/jsm/inspector/ui/Tab.js";
import { Physics } from "@nmnsl/three-rapier.js";
import { configureInspector } from "@/utils/inspector";

@singleton()
export class DebugService {
	public readonly scene: Scene;
	public readonly rendererInstance: AppRenderer;

	public enabled: boolean;

	private _physics?: Physics;
	private _physicsLines?: LineSegments;

	constructor(
		@inject(AppModule) public readonly app: AppModule,
		@inject(RendererService) public readonly rendererService: RendererService,
		@inject(CameraService) public readonly cameraService: CameraService,
		@inject(WorldService) public readonly worldService: WorldService,
		@inject(PhysicsService) public readonly physicsService: PhysicsService,
		@inject(CharacterService)
		public readonly characterService: CharacterService,
		@inject(DecorService) public readonly decorService: DecorService,
		@inject(ProjectsService) public readonly projectsService: ProjectsService,
		@inject(UrlService) public readonly urlService: UrlService,
	) {
		this.enabled = true;
		this.rendererInstance = this.app.renderer.instance()!;
		this.scene = this.app.world.scene();
	}

	/**
	 * @description Create the physics debug line-segments and keep them in sync with the Rapier world each frame..
	 */
	public async setupPhysicsLines(): Promise<void> {
		this._physics = await this.physicsService.ready();

		const physicsLines = new LineSegments(
			new BufferGeometry(),
			new MeshBasicMaterial({ color: 0x05c608 }),
		);
		physicsLines.frustumCulled = false;
		this.scene.add(physicsLines);
		this._physicsLines = physicsLines;
	}

	public setupInspector(): void {
		const inspector = this.app.debug.inspector();
		if (!inspector) return;

		configureInspector(inspector, (type, value) => {
			self?.postMessage({
				type: `$tweakpane-${type}`,
				value,
			});
		});
	}

	public enableControls(enabled: boolean = this.enabled): void {
		const appDebug = this.app.debug;
		const orbitControls = appDebug.getCameraControls() as
			| OrbitControls
			| undefined;
		const miniOrbitControls = appDebug.getMiniCameraControls() as
			| OrbitControls
			| undefined;

		if (orbitControls) orbitControls.enabled = !!enabled;
		if (miniOrbitControls) miniOrbitControls.enabled = !!enabled;
	}

	/**
	 * Hand the camera to the orbit controls for manual inspection: turn the
	 * cursor parallax off, enable the controls, and pivot them around the
	 * camera's current look-at point.
	 */
	public enableOrbitMode(enabled: boolean): void {
		this.cameraService.setParallaxEnabled(!enabled);
		this.enableControls(enabled);
		if (!enabled) return;

		const orbitControls = this.app.debug.getCameraControls() as
			| OrbitControls
			| undefined;
		orbitControls?.target.copy(this.cameraService.getLookAt());
	}

	public enableAxesHelper(enabled: boolean = this.enabled): void {
		const appDebug = this.app.debug;
		const axesHelper = appDebug.getAxesHelper();
		if (axesHelper) axesHelper.visible = !!enabled;
	}

	public enablePhysicsLines(enabled: boolean = this.enabled): void {
		if (this._physicsLines) this._physicsLines.visible = !!enabled;
	}

	public handleDebugEnabledChange(enabled?: boolean): void {
		this.enabled = !!enabled;

		this.app.debug.enabled(this.enabled);
		this.enableControls();
		this.enableAxesHelper();
		this.enablePhysicsLines();
	}

	public handleDebugChange(props: { type: string; value: unknown }): void {
		const [folderTitle, bladeTitle] = props.type.split("~");
		const firstFolderTitle = Object.keys(DEBUG_OPTIONS)[0];
		const firstFolderParams = firstFolderTitle
			? DEBUG_OPTIONS[firstFolderTitle]
			: undefined;
		const firstBladeTitle = firstFolderParams
			? Object.keys(firstFolderParams)[0]
			: undefined;

		if (
			folderTitle &&
			bladeTitle &&
			(this.enabled ||
				(folderTitle === firstFolderTitle && bladeTitle === firstBladeTitle))
		)
			DEBUG_OPTIONS[folderTitle]?.[bladeTitle]?.func({
				...props,
				self: this,
			});
	}

	update(): void {
		if (this._physicsLines?.visible) {
			const buffers = this._physics?.world.debugRender();

			if (!buffers) return;

			this._physicsLines?.geometry.setAttribute(
				"position",
				new BufferAttribute(buffers.vertices, 3),
			);
			this._physicsLines?.geometry.setAttribute(
				"color",
				new BufferAttribute(buffers.colors, 4),
			);
		}
	}
}
