import { AppRenderer } from "@quick-threejs/reactive";
import { AppModule } from "@quick-threejs/reactive/worker";
import { AmbientLight, Color, PointLight, Scene, WebGLRenderer } from "three";
import { LightProbeGridHelper } from "three/examples/jsm/helpers/LightProbeGridHelper.js";
import { LightProbeGrid } from "three/examples/jsm/lighting/LightProbeGrid.js";
import { inject, Lifecycle, scoped } from "tsyringe";

/** Light-probe (global illumination) bake parameters. */
const GI_PARAMS = {
	enabled: true,
	showProbes: false,
	resolution: 6,
};

/**
 * Scene-wide environment: background, lights, and the light-probe (GI) bake.
 * Geometry lives in the dedicated submodules (decor owns the room model + boxes,
 * plus character, projects, physics).
 */
@scoped(Lifecycle.ContainerScoped)
export class WorldService {
	private readonly _scene: Scene;
	private readonly _rendererInstance?: AppRenderer;

	// Exposed for the debug panel (assigned in setupEnv).
	public pointLight!: PointLight;
	public ambientLight!: AmbientLight;

	private _probes?: LightProbeGrid;
	private _probesHelper?: LightProbeGridHelper;

	constructor(@inject(AppModule) private readonly _app: AppModule) {
		this._scene = this._app.world.scene();
		this._rendererInstance = this._app.renderer.instance();
	}

	/** Background and lights. (The room model lives in the decor service.) */
	setupEnv(): void {
		if (!this._rendererInstance) throw new Error("Renderer not found");

		this._scene.background = new Color(0x07070a);

		// Lights
		const light = new PointLight(0xaaaaaa, 40);
		light.position.set(0, 4.5, 0);
		light.castShadow = true;
		light.shadow.mapSize.setScalar(256);
		light.shadow.radius = 10;
		light.shadow.normalBias = -0.02;
		this._scene.add(light);
		this.pointLight = light;

		// Dim ambient to keep the GI contribution visible
		const ambient = new AmbientLight(0xffffff, 0.125);
		this._scene.add(ambient);
		this.ambientLight = ambient;
	}

	/** Set the scene background colour (hex string). */
	setBackground(color: string): void {
		this._scene.background = new Color(color);
	}

	/** Toggle the baked light-probe volume's contribution. */
	setProbesVisible(visible: boolean): void {
		if (this._probes) this._probes.visible = visible;
	}

	/** Toggle the light-probe grid helper (debug visualization of probes). */
	setProbesHelperVisible(visible: boolean): void {
		if (this._probesHelper) this._probesHelper.visible = visible;
	}

	/**
	 * Bake the light-probe volume. Must run after all meshes (character, decor,
	 * projects) have been added so they contribute to the GI.
	 */
	async bake(resolution: number = GI_PARAMS.resolution): Promise<void> {
		if (!this._rendererInstance) throw new Error("Renderer not found");

		if (this._probes) {
			this._scene.remove(this._probes);
			this._probes.dispose();
		}

		const probes = new LightProbeGrid(
			5.6,
			4.7,
			5.6,
			resolution,
			resolution,
			resolution,
		);
		probes.position.set(0, 2.45, 0);
		probes.bake(
			this._rendererInstance as unknown as WebGLRenderer,
			this._scene,
			{
				cubemapSize: 32,
				near: 0.05,
				far: 20,
			},
		);
		probes.visible = GI_PARAMS.enabled;
		this._scene.add(probes);
		this._probes = probes;

		if (!this._probesHelper) {
			this._probesHelper = new LightProbeGridHelper(probes);
			this._probesHelper.visible = GI_PARAMS.showProbes;
			this._scene.add(this._probesHelper);
		} else {
			this._probesHelper.probes = probes;
			this._probesHelper.update();
		}
	}
}
