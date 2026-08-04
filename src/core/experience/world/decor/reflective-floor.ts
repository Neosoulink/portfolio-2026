import {
	BufferGeometry,
	Color,
	ColorRepresentation,
	Matrix4,
	MeshStandardMaterial,
	ShaderChunk,
	ShaderMaterial,
	Texture,
} from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

export interface ReflectiveFloorOptions {
	textureWidth?: number;
	textureHeight?: number;
	clipBias?: number;
	roughnessMap?: Texture;
	normalMap?: Texture;
	metalness?: number;
	/** Real vertex relief (needs a subdivided plane). The reflection UV stays
	 * projected from the undisplaced plane, so the mirror remains correct and
	 * the raised stones read as poking out of the water. */
	displacementMap?: Texture;
	displacementScale?: number;
	displacementBias?: number;
	/** Tint of the rough (stone) spots; the wet mirror areas stay untouched. */
	roughColor?: ColorRepresentation;
	/** Tint strength: 0 = untinted (default), 1 = fully colored stones. */
	roughColorMix?: number;
}

/**
 * Wet-rock mirror floor (arkon.digital technique): three's `Reflector` renders
 * the mirrored scene, but its stock `ShaderMaterial` is swapped for a
 * `MeshStandardMaterial` patched via `onBeforeCompile`, keeping PBR lighting.
 *
 * The reflection is added to the diffuse light masked by the roughness map
 * (dark = smooth = mirror, bright = rock = matte), so the rocks read as
 * half-submerged in water. A widened GGX lobe plus a procedural, time-animated
 * specular color gives the rocks their broad colored sheen.
 */
export class ReflectiveFloor extends Reflector {
	/** The PBR material driving the floor (exposed for the debug panel). */
	public readonly standardMaterial: MeshStandardMaterial;

	/** Live shader uniforms (shared by reference with the compiled program). */
	public readonly uniforms = {
		uTime: { value: 0 },
		/** Roughness value above which the mirror image fully disappears. */
		uReflectCutoff: { value: 0.5 },
		/** Tint of the rough (stone) spots. */
		uRoughColor: { value: new Color(0xffffff) },
		/** Tint strength: 0 = off, 1 = fully colored stones. */
		uRoughColorMix: { value: 0 },
	};

	constructor(geometry: BufferGeometry, options: ReflectiveFloorOptions = {}) {
		super(geometry, {
			textureWidth: options.textureWidth,
			textureHeight: options.textureHeight,
			clipBias: options.clipBias ?? 0.003,
		});

		// Steal what the base class built, then retire its ShaderMaterial. The
		// base onBeforeRender mutates this same Matrix4 every frame, so the
		// reference stays live inside our patched shader.
		const baseMaterial = this.material as ShaderMaterial;
		const reflectionTexture = this.getRenderTarget().texture;
		const textureMatrix = baseMaterial.uniforms.textureMatrix!.value as Matrix4;
		baseMaterial.dispose();

		const material = new MeshStandardMaterial({
			color: 0xffffff,
			metalness: options.metalness ?? 0.5,
			roughnessMap: options.roughnessMap,
			normalMap: options.normalMap,
			displacementMap: options.displacementMap,
			displacementScale: options.displacementScale ?? 0,
			displacementBias: options.displacementBias ?? 0,
		});

		if (options.roughColor !== undefined)
			this.uniforms.uRoughColor.value.set(options.roughColor);
		if (options.roughColorMix !== undefined)
			this.uniforms.uRoughColorMix.value = options.roughColorMix;

		material.onBeforeCompile = (shader) => {
			shader.uniforms.tDiffuse = { value: reflectionTexture };
			shader.uniforms.textureMatrix = { value: textureMatrix };
			shader.uniforms.uTime = this.uniforms.uTime;
			shader.uniforms.uReflectCutoff = this.uniforms.uReflectCutoff;
			shader.uniforms.uRoughColor = this.uniforms.uRoughColor;
			shader.uniforms.uRoughColorMix = this.uniforms.uRoughColorMix;

			shader.vertexShader = shader.vertexShader
				.replace(
					"#include <common>",
					/* glsl */ `
					uniform mat4 textureMatrix;
					varying vec4 v_Uv;

					#include <common>`,
				)
				.replace(
					"void main() {",
					/* glsl */ `void main() {
					v_Uv = textureMatrix * vec4( position, 1.0 );`,
				);

			shader.fragmentShader = shader.fragmentShader
				.replace(
					"#include <common>",
					/* glsl */ `
					uniform sampler2D tDiffuse;
					uniform float uTime;
					uniform float uReflectCutoff;
					uniform vec3 uRoughColor;
					uniform float uRoughColorMix;
					varying vec4 v_Uv;

					// Function from Iñigo Quiles
					// www.iquilezles.org/www/articles/functions/functions.htm
					float cubicPulse( float c, float w, float x ){
						x = abs(x - c);
						if( x>w ) return 0.0;
						x /= w;
						return 1.0 - x*x*(3.0-2.0*x);
					}

					// Cheap "blurry environment" for the rock tops: distance
					// dimming + a fresnel-like brim + a time-animated color wash.
					vec3 diffuseReflections(vec3 viewVec){
						float dimmingFactor = (1.35 - viewVec.z / 4.);
						vec3 baseColor = vec3(0.15 * dimmingFactor);

						vec3 diffuseColor = baseColor + 1.0 * cubicPulse(0.75,0.5,sqrt(pow(viewVec.x*1.3,2.) + pow(viewVec.z*0.6-1.75,2.)));

						float grn = cos(uTime * 1.5)*0.4+0.4;
						float blu = sin(uTime * 1.5)*0.3+0.6;
						diffuseColor += 0.75 * vec3(0.1, grn, blu);

						return diffuseColor;
					}

					#include <common>`,
				)
				.replace(
					"void main() {",
					/* glsl */ `void main() {
					vec4 reflectionColor = texture2DProj( tDiffuse, v_Uv );`,
				)
				// Tint the rough (stone) spots before lighting so they stay properly
				// lit/shadowed; the wet mirror areas (mask ~0) keep the base color.
				.replace(
					"#include <roughnessmap_fragment>",
					/* glsl */ `#include <roughnessmap_fragment>
					diffuseColor.rgb = mix(
						diffuseColor.rgb,
						uRoughColor,
						smoothstep(0.0, uReflectCutoff, roughnessFactor) * uRoughColorMix
					);`,
				)
				// Widen the GGX specular lobe so the sheen spreads across the rocks.
				.replace(
					"#include <lights_physical_pars_fragment>",
					ShaderChunk.lights_physical_pars_fragment.replace(
						"float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;",
						"float denom = pow2( pow(dotNH, 0.25) * 0.999 ) * ( a2 - 1.0 ) + 1.0;",
					),
				)
				.replace(
					"#include <lights_physical_fragment>",
					/* glsl */ `#include <lights_physical_fragment>
					material.specularColor = mix( vec3( 0.04 ), diffuseReflections(vViewPosition), sqrt(metalnessFactor) );`,
				)
				// Mirror image where the roughness map is dark (smooth = wet).
				.replace(
					"vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;",
					/* glsl */ `vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
					totalDiffuse += mix(reflectionColor.rgb, vec3(0.), smoothstep(0., uReflectCutoff, material.roughness));`,
				);
		};
		material.customProgramCacheKey = () => "reflective-floor";

		this.material = material;
		this.standardMaterial = material;
	}
}
