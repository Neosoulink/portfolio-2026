import {
	ACESFilmicToneMapping,
	AgXToneMapping,
	BasicShadowMap,
	CineonToneMapping,
	ColorManagement,
	CustomToneMapping,
	LinearSRGBColorSpace,
	LinearToneMapping,
	NeutralToneMapping,
	NoToneMapping,
	PCFShadowMap,
	ReinhardToneMapping,
	SRGBColorSpace,
	VSMShadowMap,
} from "three";
import { BindingParams } from "tweakpane";

import { ROUTES } from "@/constants/routes.constant";
import { DebugService } from "@/core/experience/debug/debug.service";

export const DEBUG_OPTIONS: Record<
	string,
	Record<
		string,
		{
			default: unknown;
			config?: BindingParams;
			func: (props: {
				self: DebugService;
				type: string;
				value: unknown;
			}) => unknown;
		}
	>
> = {
	Base: {
		"Enable Debug": {
			default: import.meta.env?.DEV,
			func: ({ self, value }) => self.handleDebugEnabledChange(!!value),
		},
		"Enable Controls": {
			default: true,
			func: ({ self, value }) => self.enableControls(!!value),
		},
		"Enable Axes Helper": {
			default: true,
			func: ({ self, value }) => self.enableAxesHelper(!!value),
		},
		"Enable Physics Lines": {
			default: true,
			func: ({ self, value }) => self.enablePhysicsLines(!!value),
		},
	},
	Camera: {
		Reset: {
			default: "$button",
			func: ({ self }) => self.cameraService.reset(),
		},
		"Frame Home": {
			default: "$button",
			func: ({ self }) => self.cameraService.frameRoute(ROUTES.HOME),
		},
		"Frame Projects": {
			default: "$button",
			func: ({ self }) => self.cameraService.frameRoute(ROUTES.PROJECTS),
		},
		"Replay Intro": {
			default: "$button",
			func: ({ self }) => self.cameraService.playIntro(),
		},
		"Pointer Parallax": {
			default: true,
			func: ({ self, value }) => self.cameraService.setParallaxEnabled(!!value),
		},
		"Orbit Mode": {
			default: import.meta.env?.DEV,
			func: ({ self, value }) => self.enableOrbitMode(!!value),
		},
	},
	Renderer: {
		"Auto Clear": {
			default: true,
			func: ({ self, value }) => (self.rendererInstance.autoClear = !!value),
		},
		"Clear Color": {
			default: "#262a2b",
			func: ({ self, value }) =>
				self.rendererInstance.setClearColor(
					`${value}`,
					self.rendererInstance.getClearAlpha(),
				),
		},
		"Clear Alpha": {
			default: 1,
			config: { min: 0, max: 1, step: 0.0001 },
			func: ({ self, value }) =>
				self.rendererInstance.setClearAlpha(Number(value) || 0),
		},
		"Output ColorSpace": {
			default: SRGBColorSpace,
			config: {
				options: {
					SRGBColorSpace,
					LinearSRGBColorSpace,
				},
			},
			func: ({ self, value }) =>
				(self.rendererInstance.outputColorSpace = value as any),
		},
		"Tone Mapping": {
			default: NoToneMapping,
			config: {
				options: {
					NoToneMapping,
					LinearToneMapping,
					ReinhardToneMapping,
					CineonToneMapping,
					ACESFilmicToneMapping,
					AgXToneMapping,
					NeutralToneMapping,
					CustomToneMapping,
				},
			},
			func: ({ self, value }) => {
				const renderer = self.app.renderer.instance();
				if (renderer) renderer.toneMapping = value as any;
			},
		},
		"Tone Exposure": {
			default: 1,
			config: { min: 0, max: 1, step: 0.0001 },
			func: ({ self, value }) => {
				const renderer = self.app.renderer.instance();
				if (renderer) renderer.toneMappingExposure = value as number;
			},
		},

		"Color Management": {
			default: true,
			func: ({ value }) => (ColorManagement.enabled = !!value),
		},

		"Shadows Render Map": {
			default: true,
			func: ({ self, value }) =>
				(self.rendererInstance.shadowMap.enabled = !!value),
		},
		"Shadows Auto Update": {
			default: true,
			func: ({ self, value }) =>
				((self.rendererInstance.shadowMap as any).autoUpdate = !!value),
		},
		"Shadows Needs Update": {
			default: true,
			func: ({ self, value }) =>
				((self.rendererInstance.shadowMap as any).needsUpdate = !!value),
		},
		"Shadows Type": {
			default: PCFShadowMap,
			config: {
				options: {
					BasicShadowMap,
					PCFShadowMap,
					VSMShadowMap,
				},
			},
			func: ({ self, value }) =>
				(self.rendererInstance.shadowMap.type = value as any),
		},

		Reset: {
			default: "$button",
			func: ({ self }) => self.rendererService.reset(),
		},
	},

	Lighting: {
		"Point Intensity": {
			default: 40,
			config: { min: 0, max: 150, step: 0.1 },
			func: ({ self, value }) =>
				(self.worldService.pointLight.intensity = Number(value) || 0),
		},
		"Point Color": {
			default: "#ffffff",
			func: ({ self, value }) => self.worldService.pointLight.color.set(`${value}`),
		},
		"Point Position": {
			default: { x: 0, y: 4.5, z: 0 },
			func: ({ self, value }) => {
				const v = value as { x: number; y: number; z: number };
				self.worldService.pointLight.position.set(v.x, v.y, v.z);
			},
		},
		"Ambient Intensity": {
			default: 0.05,
			config: { min: 0, max: 3, step: 0.001 },
			func: ({ self, value }) =>
				(self.worldService.ambientLight.intensity = Number(value) || 0),
		},
		"Ambient Color": {
			default: "#ffffff",
			func: ({ self, value }) =>
				self.worldService.ambientLight.color.set(`${value}`),
		},
	},

	Character: {
		Ragdoll: {
			default: "$button",
			func: ({ self }) => self.characterService.activatePhysics(),
		},
		"Restore Idle": {
			default: "$button",
			func: ({ self }) => self.characterService.deactivatePhysics(),
		},
	},

	Projects: {
		"Prev Project": {
			default: "$button",
			func: ({ self }) => self.projectsService.prev(),
		},
		"Next Project": {
			default: "$button",
			func: ({ self }) => self.projectsService.next(),
		},
	},

	Navigation: {
		"Go Home": {
			default: "$button",
			func: ({ self }) => self.urlService.navigate(ROUTES.HOME),
		},
		"Go Projects": {
			default: "$button",
			func: ({ self }) => self.urlService.navigate(ROUTES.PROJECTS),
		},
	},

	Floor: {
		Metalness: {
			default: 0.5,
			config: { min: 0, max: 1, step: 0.001 },
			func: ({ self, value }) => {
				const floor = self.decorService.floor;
				if (floor) floor.standardMaterial.metalness = Number(value) || 0;
			},
		},
		Displacement: {
			default: 0.15,
			config: { min: 0, max: 0.5, step: 0.001 },
			func: ({ self, value }) => {
				const floor = self.decorService.floor;
				if (floor) floor.standardMaterial.displacementScale = Number(value) || 0;
			},
		},
		"Reflect Cutoff": {
			default: 0.5,
			config: { min: 0.001, max: 1, step: 0.001 },
			func: ({ self, value }) => {
				const floor = self.decorService.floor;
				if (floor) floor.uniforms.uReflectCutoff.value = Number(value) || 0.001;
			},
		},
		"Rock Color": {
			default: "#ffffff",
			func: ({ self, value }) =>
				self.decorService.floor?.uniforms.uRoughColor.value.set(`${value}`),
		},
		"Rock Color Mix": {
			default: 0,
			config: { min: 0, max: 1, step: 0.001 },
			func: ({ self, value }) => {
				const floor = self.decorService.floor;
				if (floor) floor.uniforms.uRoughColorMix.value = Number(value) || 0;
			},
		},
		"Rock Repeat": {
			default: { x: 1, y: 1 },
			func: ({ self, value }) => {
				const v = value as { x: number; y: number };
				const material = self.decorService.floor?.standardMaterial;
				material?.roughnessMap?.repeat.set(v.x, v.y);
				material?.normalMap?.repeat.set(v.x, v.y);
			},
		},
		"Rock Offset": {
			default: { x: 0, y: 0 },
			config: {
				x: { min: -1, max: 1, step: 0.01 },
				y: { min: -1, max: 1, step: 0.01 },
			},
			func: ({ self, value }) => {
				const v = value as { x: number; y: number };
				const material = self.decorService.floor?.standardMaterial;
				material?.roughnessMap?.offset.set(v.x, v.y);
				material?.normalMap?.offset.set(v.x, v.y);
			},
		},
	},

	World: {
		Background: {
			default: "#ffffff",
			func: ({ self, value }) => self.worldService.setBackground(`${value}`),
		},
		"GI Enabled": {
			default: true,
			func: ({ self, value }) => self.worldService.setProbesVisible(!!value),
		},
		"Show Probes": {
			default: false,
			func: ({ self, value }) =>
				self.worldService.setProbesHelperVisible(!!value),
		},
		"Re-bake GI": {
			default: "$button",
			func: ({ self }) => self.worldService.bake(),
		},
		"Show Decor": {
			default: true,
			func: ({ self, value }) => self.decorService.setVisible(!!value),
		},
	},
};
