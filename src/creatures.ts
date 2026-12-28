import { compose, type Parts } from "./compose.ts";
/** Creatures that the kit publishes. Any other mix of parts works the same way. */
export const recipesOf: Record<string, Parts> = {
  griffin: { body: "lion", head: "eagle", headSize: 1.35, neck: 0.72, forelegs: "talons", wings: "feather", wingSpan: 1.75, tail: "whip", scale: 1.25 },
  dragon: { body: "lion", head: "dragon", neck: 1.12, headSize: 1.15, forelegs: "lion", horns: "crown", wings: "web", wingSpan: 2, tail: "spade", ridge: "spikes", scale: 1.7 },
  pegasus: { body: "horse", head: "horse", wings: "feather", wingSpan: 1.35 },
};
export const griffin = compose(recipesOf.griffin), dragon = compose(recipesOf.dragon), pegasus = compose(recipesOf.pegasus);
