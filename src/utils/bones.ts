import { Bone, SkinnedMesh } from "three";

export function getDominantBone(mesh: SkinnedMesh): Bone | undefined {
	const { skeleton, geometry } = mesh;
	const skinIndex = geometry.attributes.skinIndex;
	const skinWeight = geometry.attributes.skinWeight;
	if (!skinIndex || !skinWeight || !skeleton) return undefined;
	const totals = new Float32Array(skeleton.bones.length);
	for (let i = 0; i < skinIndex.count; i++) {
		for (let j = 0; j < 4; j++) {
			const boneIndex = skinIndex.getComponent(i, j);
			const weight = skinWeight.getComponent(i, j);
			if (totals[boneIndex]) totals[boneIndex] += weight;
		}
	}
	let maxIndex = 0;
	for (let i = 1; i < totals.length; i++) {
		const totalI = totals[i],
			totalMax = totals[maxIndex];
		if (
			typeof totalI === "number" &&
			typeof totalMax === "number" &&
			totalI > totalMax
		)
			maxIndex = i;
	}
	return skeleton.bones[maxIndex];
}
