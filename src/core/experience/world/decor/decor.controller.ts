import { Lifecycle, scoped } from "tsyringe";

/**
 * Reactivity surface for the decor (background boxes / orbs).
 *
 * Placeholder for now — decor has no events yet; the controller exists so the
 * module structure stays consistent and can pipe upward later.
 */
@scoped(Lifecycle.ContainerScoped)
export class DecorController {}
