import { Lifecycle, scoped } from "tsyringe";

/**
 * Reactivity surface for the physics world.
 *
 * Kept intentionally minimal for now — physics-related event streams
 * (e.g. a debug-ready signal) will be exposed here and merged upward by
 * the world controller.
 */
@scoped(Lifecycle.ContainerScoped)
export class PhysicsController {}
