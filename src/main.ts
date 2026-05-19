import { register } from "@quick-threejs/reactive";

import "./assets/css/global.css";

const isDev = import.meta.env.DEV;
const location = new URL(
	`./main.worker.${isDev ? "ts" : "js"}`,
	import.meta.url,
) as unknown as string;

if (isDev) console.log("🚧 worker location:", location);

const registerApp = () =>
	register({
		location,
		loaderDataSources: [],
		debug: {
			enabled: isDev,
			enableControls: true,
			axesSizes: 5,
			gridSizes: 10,
			withMiniCamera: true,
		},
		onReady: async () => {},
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
