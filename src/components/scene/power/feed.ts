export interface Feeding {
  /** How many substations there are shares for. */
  sites: number;
  /**
   * A row to a structure, `sites` long: each substation's share of it,
   * adding up to 1. All zero on the HVDC link.
   */
  shares: Float32Array;
  /** 1 for each structure on the HVDC link. */
  link: Uint8Array;
}

/**
 * How hard each structure's lines are working, given how hard each
 * substation is (`levels`, in their order): its substations', by their
 * shares of it. Nothing's said of the HVDC link's, which are 0.
 */
export function levelsOf(
  { sites, shares }: Pick<Feeding, "sites" | "shares">,
  levels: number[]
) {
  const structures = shares.length / sites;
  const worked = new Float32Array(structures);

  for (let i = 0; i < structures; i++) {
    let level = 0;

    for (let site = 0; site < sites; site++) {
      level += shares[i * sites + site] * levels[site];
    }

    worked[i] = level;
  }

  return worked;
}
