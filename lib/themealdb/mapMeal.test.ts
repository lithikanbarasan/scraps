import { describe, expect, it } from "vitest";

import { ingredientFilterQueries } from "./mapMeal";

describe("ingredientFilterQueries", () => {
  it("adds the plural form, which TheMealDB usually uses for produce", () => {
    expect(ingredientFilterQueries("Mushroom")).toEqual(["Mushroom", "Mushrooms"]);
  });

  it("adds the singular form for plural names", () => {
    expect(ingredientFilterQueries("Carrots")).toEqual(["Carrots", "Carrot"]);
  });

  it("keeps the full name first, then the last word, each with its other form", () => {
    expect(ingredientFilterQueries("Bell Pepper")).toEqual([
      "Bell Pepper",
      "Bell Peppers",
      "Pepper",
      "Peppers",
    ]);
  });

  it("returns nothing for a blank name", () => {
    expect(ingredientFilterQueries("   ")).toEqual([]);
  });
});
