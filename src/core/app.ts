import { AppModule, launchApp } from "@quick-threejs/reactive/worker";
import { take } from "rxjs";
import { container as TContainer } from "tsyringe";
import { ExperienceModule } from "./experience/experience.module";

launchApp({
	onReady: (qtApp) => {
		const { module: appModule } = qtApp;
		const container = TContainer.createChildContainer();

		container.register(AppModule, { useValue: appModule });

		const experience = container.resolve(ExperienceModule);

		// Initialize once, even if load-completed re-emits.
		appModule.loader
			.getLoadCompleted$()
			.pipe(take(1))
			.subscribe(() => {
				experience.init();
			});
	},
});
