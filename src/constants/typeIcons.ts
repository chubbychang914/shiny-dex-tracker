const typeIconModules = import.meta.glob<string>('/src/assets/images/typeIcons/*.png', {
  eager: true,
  import: 'default'
})

/** Icon URL for a Pokémon type (empty string when there is no icon) */
export const getTypeIconUrl = (type: string): string =>
  typeIconModules[`/src/assets/images/typeIcons/${type}.png`] ?? ''
