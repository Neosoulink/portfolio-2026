import { register, RendererType } from "@quick-threejs/reactive";
import Stats from "stats.js";
import { Pane } from "tweakpane";

import { configureTweakpane } from "./utils/tweakpane";
import { setupUrlBridge } from "./utils/url-bridge";

import characterPath from "./assets/models/low-poly-character.glb?url";
import worldDecors from "./assets/models/world-decors.glb?url";
import floorDisplacementImageUrl from "./assets/textures/floor/displacement.webp?url";
import floorNormalMapImageUrl from "./assets/textures/floor/normal.jpg?url";
import floor2DisplacementImageUrl from "./assets/textures/floor2/displacement.jpg?url";
import floor2NormalMapImageUrl from "./assets/textures/floor2/normal.jpg?url";
import floor3DisplacementImageUrl from "./assets/textures/floor3/displacement.jpg?url";
import floor3NormalMapImageUrl from "./assets/textures/floor3/normal.jpg?url";
import floor4DisplacementImageUrl from "./assets/textures/floor4/displacement.jpg?url";
import floor4NormalMapImageUrl from "./assets/textures/floor4/normal.jpg?url";

import "./assets/css/global.css";

const isDev = import.meta.env.DEV;
const isWebGpu = false;
const locationPath = `./${isDev ? "core/" : ""}app.${isDev ? "ts" : "js"}`;
const location = new URL(locationPath, import.meta.url) as unknown as string;

if (isDev) console.log("🚧 worker location:", location);

const registerApp = () =>
	register({
		location,
		renderer: isWebGpu ? RendererType.WEBGPU : RendererType.WEBGL,
		mainThread: isWebGpu,
		loaderDataSources: [
			{
				name: "character",
				type: "gltf",
				path: characterPath,
			},
			{
				name: "worldDecors",
				type: "gltf",
				path: worldDecors,
			},
			{
				name: "floorDisplacementImage",
				type: "image",
				path: floorDisplacementImageUrl,
			},
			{
				name: "floorNormalImage",
				type: "image",
				path: floorNormalMapImageUrl,
			},
			{
				name: "floor2DisplacementImage",
				type: "image",
				path: floor2DisplacementImageUrl,
			},
			{
				name: "floor2NormalImage",
				type: "image",
				path: floor2NormalMapImageUrl,
			},
			{
				name: "floor3DisplacementImage",
				type: "image",
				path: floor3DisplacementImageUrl,
			},
			{
				name: "floor3NormalImage",
				type: "image",
				path: floor3NormalMapImageUrl,
			},
			{
				name: "floor4DisplacementImage",
				type: "image",
				path: floor4DisplacementImageUrl,
			},
			{
				name: "floor4NormalImage",
				type: "image",
				path: floor4NormalMapImageUrl,
			},
		],
		debug: {
			enabled: isDev,
			enableControls: true,
			axesSizes: 5,
			gridSizes: 10,
			// withMiniCamera: true,
			enableInspector: isWebGpu,
		},
		onReady: async (app) => {
			// Route bridge runs in every environment, not just dev.
			setupUrlBridge(app.module.getWorker());

			if (isDev && !isWebGpu) {
				const stats = new Stats();
				const pane = new Pane();
				const thread = app.module.getThread() || {};
				const worker = app.module.getWorker();
				const rootDom = window.document.body;

				configureTweakpane(pane, (type, value) => {
					(isWebGpu ? window : worker)?.postMessage({
						type: `$tweakpane-${type}`,
						value,
					});
				});

				stats.showPanel(0);
				rootDom.appendChild(stats.dom);

				thread?.getBeforeRender$?.().subscribe(() => {
					stats.begin();
				});

				thread?.getStep$?.().subscribe(() => {
					stats.end();
				});
			}
		},
	});

registerApp();

// HOW TO DISPOSE APP
// const app1 = registerApp();
// setTimeout(() => {
// 	app1.container.clearInstances();
// 	app1.container.dispose();
// 	document.onclick = null;
// }, 1500);

// setTimeout(() => {
// 	registerApp();
// }, 3000);
