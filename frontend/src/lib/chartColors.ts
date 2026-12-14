/* Categorical series colours, validated (scripts/validate_palette.js, light mode):
   adjacent CVD ΔE ≥ 11.8, normal-vision ΔE ≥ 20.5. Slots 2-5 sit below 3:1 contrast,
   so every chart ships a legend/direct labels and a table view.
   Assign in this fixed order and never cycle. Colour follows the entity, not its rank. */
export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"];
export const SCENARIO = { conservative: "#f47230", base: "#257de0", optimistic: "#00b894" } as const;
export const GRID = "#ECEAE4";
export const AXIS = "#8795A3";
