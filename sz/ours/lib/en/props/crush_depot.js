// props/crush_depot.js: the depot (sets/crush_depot.js) under the name the library's tools load a model by (props/<id>.js). Nothing of its own.
export * from '../sets/crush_depot.js';
export const townKit = () => import('../sets/town_kit.js');   // the pack's module place() needs, named here so that the tools copy it into their episode
