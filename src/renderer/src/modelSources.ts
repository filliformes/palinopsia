// The sources that play a 3D file from disk (the session carries its path in
// modelPath / modelFiles) : the Model, Strata (a scan as its cloud), and the Point Cloud
// (a model or a scan as its points).
export const MODEL_FILE_SOURCES: readonly string[] = ['gen-model', 'gen-strata', 'gen-pointcloud']

export const takesModelFile = (shaderId: string | null | undefined): boolean => !!shaderId && MODEL_FILE_SOURCES.includes(shaderId)

/** The sources that show a picture file from disk (the Stamp's copies), carried the
 *  same way (modelPath / modelName) : the session media check follows it too. */
export const PICTURE_FILE_SOURCES: readonly string[] = ['gen-stamp', 'gen-specimen']

/** A source whose slot carries a file of its own (a model, a scan or a picture). */
export const takesSourceFile = (shaderId: string | null | undefined): boolean => takesModelFile(shaderId) || (!!shaderId && PICTURE_FILE_SOURCES.includes(shaderId))

/** The sources that draw a real depth of themselves (a 3D object : TRUE DEPTH). */
export const DEPTH_OBJECT_SOURCES: readonly string[] = ['gen-model', 'gen-gridmesh']

/** Does this layer show a 3D object in the slot its A/B crossfade shows more (A up to
 *  0.5) : what a Point Cloud lifting it stands on instead of the depth AI. The same
 *  choice as the engine's (Compositor ISFLayer.sideObject). */
export function layerShowsObject(l: { sourceA: { kind: string; shaderId?: string | null }; sourceB?: { kind: string; shaderId?: string | null } | null; sourceMix: number } | undefined): boolean {
  if (!l) return false
  const b = l.sourceB && l.sourceB.kind !== 'none' ? l.sourceB : null
  const s = b && l.sourceMix > 0.5 ? b : l.sourceA
  return s?.kind === 'generator' && !!s.shaderId && DEPTH_OBJECT_SOURCES.includes(s.shaderId)
}
