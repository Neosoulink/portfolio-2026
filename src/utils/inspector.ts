import type { Inspector } from "three/examples/jsm/inspector/Inspector.js";

import { DEBUG_OPTIONS } from "@/constants/debug.constant";

const HEX_COLOR_REGEX = /^#[0-9a-f]{3,8}$/i;

/** ValueColor emits numbers; funcs expect the same hex strings tweakpane emitted. */
const toHexString = (value: unknown) =>
	typeof value === "number"
		? `#${value.toString(16).padStart(6, "0")}`
		: `${value}`;

export const configureInspector = (
	inspector: Inspector,
	onChange?: (type: string, value: unknown) => unknown,
) => {
	const params: Record<string, any> = {};

	Object.keys(DEBUG_OPTIONS).forEach((folderTitle) => {
		const folderParams = DEBUG_OPTIONS[folderTitle];
		if (!folderParams) return;

		const group = inspector.createParameters(folderTitle);

		Object.keys(folderParams).forEach((bladeLabel) => {
			const blade = folderParams[bladeLabel]!;
			const type = `${folderTitle}~${bladeLabel}`;
			const config = blade.config as
				| {
						min?: number;
						max?: number;
						step?: number;
						options?: Record<string, any>;
				  }
				| undefined;

			if (blade.default === "$button") {
				params[bladeLabel] = () => onChange?.(type, true);
				return group.add(params, bladeLabel);
			}

			params[bladeLabel] = blade.default;

			if (config?.options)
				return group
					.add(params, bladeLabel, config.options)
					.onChange((value) => onChange?.(type, value));

			if (
				typeof blade.default === "string" &&
				HEX_COLOR_REGEX.test(blade.default)
			)
				return group
					.addColor(params, bladeLabel)
					.onChange((value) => onChange?.(type, toHexString(value)));

			if (typeof blade.default === "object" && blade.default !== null) {
				const vector = { ...(blade.default as Record<string, number>) };
				const vectorFolder = group.addFolder(bladeLabel);

				params[bladeLabel] = vector;

				return Object.keys(vector).forEach((axis) =>
					vectorFolder
						.add(vector, axis)
						.onChange(() => onChange?.(type, { ...vector })),
				);
			}

			if (
				typeof blade.default === "number" &&
				config?.min !== undefined &&
				config?.max !== undefined
			)
				return group
					.add(params, bladeLabel, config.min, config.max, config.step)
					.onChange((value) => onChange?.(type, value));

			return group
				.add(params, bladeLabel)
				.onChange((value) => onChange?.(type, value));
		});
	});
};
