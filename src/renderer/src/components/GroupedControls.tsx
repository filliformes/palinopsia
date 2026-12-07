import type { ModTarget } from '@shared/types'
import { inputsForShader, type IsfInputDesc } from '../shaders/isf/inputs'
import { AutoControls } from './AutoControls'

type Value = number | number[]

/** A shader's controls sorted into titled columns, for the sources and FX with
 *  too many parameters to read as one wrapped row. Each group lists its inputs by
 *  NAME in the order they show; an input no group names lands in a last "more"
 *  column, so a new parameter can never go missing from the Inspector. The title
 *  colors follow the column order (the same four everywhere) unless one is given. */
export interface ControlGroup {
  title: string
  inputs: string[]
  color?: string
}

const COL = {
  accent: 'rgb(var(--c-accent))',
  accent2: 'rgb(var(--c-accent2))',
  earth: 'rgb(184 138 98)',
  violet: 'rgb(176 127 224)',
  muted: 'rgb(var(--c-muted))'
}
const ORDER = [COL.accent, COL.accent2, COL.earth, COL.violet]

const g = (title: string, ...inputs: string[]): ControlGroup => ({ title, inputs })

// Only the shaders whose parameters read as a jumble in one row (the audit of
// 2026-10-13 : the heaviest sources, nodes and FX, and the whole organic family so
// it reads alike). The lighter ones stay one row.
// THE RULE (Vincent) : the most logical order for exploring and creating, in the
// least space. The panel is as tall as its longest column, so the columns are
// BALANCED (up to four; a long column beside short ones is blank space), and a
// column never holds an XY pad (pads stand at the right).
export const CONTROL_GROUPS: Record<string, ControlGroup[]> = {
  // ── Sources ──
  // Collage : what plays · how the frame is cut · how the pieces meet · how the
  // wall changes over time.
  'gen-collage': [
    g('films', 'feed', 'films', 'hold', 'speed', 'vary', 'zoom'),
    g('pieces', 'shape', 'cuts', 'stack', 'warp', 'rotate', 'mask'),
    g('edges', 'gap', 'torn', 'contour', 'curve', 'contourMode', 'fxFirst'),
    g('deal', 'deal', 'rate', 'xfade', 'churn', 'freeze')
  ],
  'gen-fluctuations': [
    g('vacuum', 'energy', 'scale', 'uncertainty', 'speed', 'depth', 'glow'),
    g('pairs', 'pairs', 'lifetime', 'pairBurst', 'audio'),
    g('plates', 'plates', 'gap', 'angle', 'pull'),
    g('color', 'palette', 'ground')
  ],
  'oil-cloud': [
    g('shape', 'grow', 'density', 'density2', 'swirl', 'evolve', 'audio'),
    g('view', 'rotation', 'zoom', 'light', 'lit', 'warm', 'cool', 'ground'),
    g('paint', 'brush', 'mixing', 'impasto')
  ],
  // Light Dots : the dots · their motion · the lens · the color
  'light-dots': [
    g('dots', 'dots', 'edge', 'size', 'sizes', 'seed'),
    g('motion', 'swell', 'life', 'drift', 'speed', 'frames', 'audio'),
    g('lens', 'aperture', 'distort', 'focus', 'rim', 'fringe', 'rings', 'glow'),
    g('color', 'colors', 'tint', 'brightness', 'behind')
  ],
  // Scratched Words : the drawing · the letters · the scratch · the film
  'gen-scratchwords': [
    g('drawing', 'rate', 'show', 'place', 'audio', 'seed'),
    g('letters', 'size', 'hand', 'nail', 'jitter', 'lean'),
    g('scratch', 'tremble', 'breaks', 'depth', 'glow'),
    g('film', 'ground', 'cover', 'dye', 'light', 'flicker', 'grain')
  ],
  // Fingernail : the drawing · the marks · the hand · the film
  'fingernail': [
    g('drawing', 'rate', 'printed', 'keep', 'audio', 'seed'),
    g('marks', 'marks', 'span', 'width', 'curve', 'wet', 'chips'),
    g('hand', 'spread', 'direction', 'angle', 'drift', 'handX', 'handY'),
    g('film', 'emulsion', 'light', 'grain')
  ],
  // Thick Paint : the drawing · the paint · the marks · the light · the film
  'thick-paint': [
    g('drawing', 'rate', 'melt', 'under', 'flicker', 'seed'),
    g('paint', 'strokes', 'size', 'thickness', 'bristles', 'knife', 'mixing', 'paints', 'color'),
    g('marks', 'swirl', 'stars', 'glyphs', 'audio'),
    g('light', 'light', 'gloss', 'wander', 'lightX', 'lightY'),
    g('film', 'magnify', 'format')
  ],
  'cloud-study': [
    g('cloud', 'coverage', 'scale', 'detail', 'drift', 'evolve', 'horizon', 'audio'),
    g('light', 'sun', 'sunHeight', 'glow', 'shadow', 'sky', 'light', 'shade'),
    g('paint', 'brush', 'mixing', 'impasto', 'canvas')
  ],
  // Automata : the page and its time · the glyph's body and what it hears · its
  // traces, look and colors (three balanced columns of 15, 14 and 16)
  'gen-automata': [
    g('page and time', 'cols', 'rows', 'layout', 'spacing', 'stretch', 'seed', 'newPage', 'newGlyph', 'rate', 'sync', 'order', 'morph', 'morphTime', 'vary', 'varyBy'),
    g('body', 'symmetry', 'detail', 'density', 'birth', 'survive', 'steps', 'margin', 'split', 'round', 'weight', 'breathe', 'hits', 'audio', 'side'),
    g('traces, look, color', 'traces', 'length', 'bundle', 'turns', 'pad', 'line', 'frame', 'signal', 'look', 'dots', 'dotSize', 'ink', 'paper', 'ground', 'invert', 'hue')
  ],
  // One Line : the picture and its dots · the line and how much of it shows ·
  // redrawing, the sound and the colors (three columns of 9)
  'gen-oneline': [
    g('picture and dots', 'picture', 'motion', 'contrast', 'cut', 'invert', 'dots', 'relax', 'stability', 'rate'),
    g('line', 'weight', 'byDark', 'smooth', 'dotSize', 'tremble', 'boil', 'amount', 'travel', 'drawTime'),
    g('redraw, sound, color', 'redraw', 'hits', 'audioTremble', 'audioDraw', 'paper', 'ink', 'ink2', 'gradient', 'pen')
  ],
  // Quasicrystal Tiling : the floor and how it moves · the flip waves and the sound ·
  // how the tiles are drawn · their colors (9, 8, 7, 8)
  'gen-quasi': [
    g('tiling', 'symmetry', 'size', 'wander', 'drift', 'flash', 'rotate', 'spin', 'travel', 'heading'),
    g('waves and sound', 'wave', 'waves', 'sync', 'waveSpeed', 'waveWidth', 'hits', 'audio', 'pulse'),
    g('look', 'draw', 'colorBy', 'line', 'gap', 'shade', 'vary', 'rings'),
    g('colors', 'color1', 'color2', 'color3', 'color4', 'lineColor', 'flashColor', 'ground', 'groundOpacity')
  ],
  // Echo Lines : the curve · the stack of its copies · the look · the colors (9, 9, 5, 6)
  'gen-echolines': [
    g('curve', 'source', 'clear', 'speed', 'detail', 'taper', 'row', 'amp', 'relax', 'hits'),
    g('stack', 'copies', 'delay', 'direction', 'spacing', 'tilt', 'baseline', 'width', 'shift', 'mirror'),
    g('look', 'look', 'line', 'count', 'colorFlow', 'fog'),
    g('colors', 'color1', 'color2', 'color3', 'lineColor', 'ground', 'groundOpacity')
  ],
  // Specimen : the picture and the window · its patches and its travel · the flow ·
  // the drawing, the light and the look (four columns of 12, 13, 12 and 12; the four
  // corners are XY pads, at the right)
  'gen-specimen': [
    g('picture and window', 'read', 'sample', 'scan', 'next', 'every', 'fade', 'even', 'winX', 'winY', 'size', 'fill', 'tile'),
    g('patches and travel', 'spread', 'turn', 'life', 'density', 'seed', 'reshuffle', 'travel', 'pace', 'heading', 'hop', 'sync', 'breathe', 'drift'),
    g('flow', 'flow', 'speed', 'loop', 'along', 'downhill', 'swirl', 'eddy', 'evolve', 'arrows', 'reach', 'mask', 'invert'),
    g('drawing, light, look', 'draw', 'brush', 'undo', 'clear', 'relief', 'lightAngle', 'lightHeight', 'orbit', 'show', 'saturation', 'brightness', 'contrast')
  ],
  // Stamp : what lays a copy and where · what a copy looks like · how the pile lives
  // (three columns of 11, 13 and 11)
  // Hyperspace : the object · its turning planes · the quarter turn, the sound, the
  // camera · color and light (four columns of 11, 12, 10 and 10)
  'gen-hyperspace': [
    g('the object', 'shape', 'dimension', 'project', 'lens', 'bend', 'edges', 'vertices', 'faces', 'look', 'width', 'dot'),
    g('turning', 'spin', 'xy', 'xz', 'yz', 'xw', 'yw', 'zw', 'xv', 'yv', 'zv', 'wv', 'sixth'),
    g('turn inside out, sound, view', 'turn', 'turnPlane', 'turnTime', 'turnSync', 'hits', 'audio', 'pulse', 'zoom', 'tilt', 'orbit'),
    g('color and light', 'glow', 'colorBy', 'palette', 'hue', 'fade', 'trail', 'echo', 'echoGap', 'side', 'ground')
  ],
  // Folding Chain : the chain and its fold · its body and the view · the active
  // stretches · the look (four columns of 9, 10, 8 and 10)
  'gen-foldchain': [
    g('the chain and its fold', 'beads', 'foldMode', 'condense', 'cycle', 'beatFold', 'ease', 'fold', 'unfold', 'reseed'),
    g('body and view', 'stiffness', 'heat', 'audioHeat', 'speed', 'pull', 'zoom', 'tilt', 'orbit', 'fade', 'trail'),
    g('active stretches', 'active', 'activeLen', 'activeSpeed', 'flare', 'audio', 'hits', 'sweep', 'activeColor'),
    g('look', 'look', 'width', 'smooth', 'glow', 'brightness', 'palette', 'bands', 'hue', 'side', 'ground')
  ],
  'gen-stamp': [
    g('what stamps, where', 'stamp', 'clear', 'notes', 'channel', 'hits', 'auto', 'sync', 'trail', 'place', 'scatter', 'grid'),
    g('the copy', 'picture', 'shape', 'size', 'sizeVary', 'rotate', 'rotVary', 'soft', 'pop', 'color', 'hueVary', 'tint', 'pitchTo', 'velTo'),
    g('the pile', 'opacity', 'blend', 'ground', 'cap', 'life', 'drift', 'fall', 'floor', 'spin', 'shrink', 'showcase')
  ],
  // three columns (a fourth wrapped under them at the Inspector's width)
  'gen-marble': [
    g('water', 'water', 'evolve', 'currents', 'swirl', 'comb', 'spacing', 'angle', 'budget', 'clear'),
    g('drops', 'auto', 'sync', 'audio', 'size', 'vary', 'crowding', 'spreadTime', 'drop', 'sprinkle', 'sprinkleN'),
    g('paint', 'tool', 'count', 'order', 'color1', 'color2', 'color3', 'color4', 'color5', 'color6')
  ],
  'gen-relief': [
    g('draw and light', 'draw', 'rate', 'speed', 'curve', 'length', 'sens', 'audio', 'sink', 'melt', 'stroke', 'clear', 'lightAngle', 'lightHeight', 'orbit', 'follow'),
    g('brush and color', 'brush', 'mode', 'size', 'convex', 'chaos', 'rough', 'fuse', 'ribs', 'dash', 'broken', 'mirror', 'fold', 'colorPick', 'color1', 'color2', 'color3', 'color4', 'color5'),
    g('material', 'relief', 'gloss', 'grain', 'dents', 'bevel', 'cavity', 'shadow', 'edge', 'edgeColor', 'film', 'filmThick', 'rainbow', 'flakes', 'glint', 'flow', 'flowSpeed', 'bands', 'split', 'ripple', 'side', 'sideUse', 'dispersion', 'rim', 'ground', 'groundOp')
  ],
  'gen-brushes': [
    // (three columns of 12, 13 and 14)
    g('who draws', 'draw', 'rate', 'pace', 'curve', 'length', 'sens', 'pen', 'penX', 'penY', 'stroke', 'undo', 'clear'),
    g('loop and brush', 'replay', 'speed', 'tail', 'hold', 'rest', 'sync', 'count', 'freeze', 'brush', 'size', 'density', 'dry', 'sway'),
    g('strokes and paint', 'spread', 'hatch', 'angle', 'paint', 'colorPick', 'color1', 'color2', 'color3', 'color4', 'color5', 'opacity', 'ground', 'groundOp')
  ],
  'gen-cells': [
    // (three columns of 11, 12 and 10; the light's pad stands at the right)
    g('growth', 'form', 'feed', 'growth', 'split', 'share', 'hits', 'maxCells', 'cycle', 'hold', 'freeze', 'reseed'),
    g('forces and camera', 'spring', 'planar', 'bulge', 'repel', 'reach', 'jitter', 'flat', 'turn', 'tilt', 'zoom', 'spin', 'sway'),
    g('look', 'look', 'material', 'palette', 'colorBy', 'size', 'shadow', 'rim', 'throb', 'glow', 'ground')
  ],
  'gen-diffuse': [
    g('curves', 'curves', 'count', 'speed', 'drift', 'people', 'sens', 'trail', 'levels', 'picture', 'reseed'),
    g('drawing and color', 'tool', 'width', 'bend', 'colorPick', 'clear', 'color1', 'color2', 'color3', 'color4', 'sides', 'along', 'breathe'),
    g('spread and finish', 'reach', 'soften', 'linger', 'detail', 'ground', 'groundOp', 'darkness', 'matte', 'bands', 'grain', 'audio')
  ],
  'gen-terrain': [
    // (three columns of 18, 18 and 15)
    g('land and steps', 'own', 'raise', 'soundSpeed', 'soundGain', 'surge', 'height', 'smooth', 'peaks', 'rough', 'settle', 'scale', 'evolve', 'edges', 'terraces', 'sharp', 'contours', 'lineWidth', 'lineColor'),
    g('colors, light, air, water', 'palette', 'colorMix', 'sunAngle', 'sunHeight', 'shadows', 'ambient', 'sunColor', 'shadowColor', 'fog', 'haze', 'sky', 'skyOp', 'water', 'waterColor', 'mirror', 'ripple', 'slick', 'slickSpread'),
    g('camera and hand', 'tilt', 'turn', 'camHeight', 'distance', 'lens', 'fly', 'spin', 'sway', 'swayRate', 'hand', 'handAmount', 'handSize', 'heal', 'people', 'restore')
  ],
  'gen-strata': [
    // (three columns of 16, 14 and 16)
    g('cloud and state', 'cloud', 'raise', 'depth', 'settle', 'density', 'size', 'shape', 'gain', 'fog', 'ground', 'state', 'ink', 'links', 'voxel', 'erode', 'erodeFrom'),
    g('sections and camera', 'sections', 'axis', 'slices', 'thick', 'between', 'sweep', 'sweepSync', 'turn', 'tilt', 'distance', 'lens', 'sway', 'swayRate', 'spin'),
    g('break, cut, panels', 'break', 'breakOn', 'breakAxis', 'blocks', 'share', 'hold', 'rebuild', 'steps', 'reveal', 'burst', 'cut', 'cutHold', 'panels', 'panelMode', 'spread', 'gap')
  ],
  'gen-pointcloud': [
    g('picture and points', 'own', 'raise', 'depth', 'settle', 'stipple', 'gain', 'ground', 'density', 'size', 'shape', 'jitter', 'fog'),
    g('camera and scan', 'turn', 'tilt', 'distance', 'lens', 'sway', 'swayRate', 'spin', 'scan', 'scanPeriod', 'scanSync'),
    g('splash, wind, hand', 'splash', 'splashOn', 'throw', 'gather', 'burst', 'wind', 'windAt', 'windAngle', 'windSpeed', 'part', 'partSize', 'people')
  ],
  'node-depthscan': [
    g('depth and slice', 'mode', 'reads', 'flip', 'sliceAt', 'sliceWidth', 'softness', 'outside', 'dim', 'invert'),
    g('sweep', 'period', 'sync', 'direction', 'position', 'restart', 'width', 'trail'),
    g('light', 'brighten', 'tint', 'glow', 'line', 'enlarge', 'rest', 'wet')
  ],
  'gen-model': [
    // (three columns of 21, 24 and 22)
    g('shape, motion, ground', 'shape', 'segments', 'thickness', 'turn', 'tilt', 'roll', 'spin', 'spinAxis', 'distance', 'lens', 'posX', 'posY', 'scale', 'wobble', 'wobbleSize', 'wobbleSpeed', 'audio', 'ground', 'groundOp', 'fog', 'depthOut'),
    g('look and finish', 'style', 'lineColor', 'lineWidth', 'edgeAngle', 'hidden', 'pointSize', 'material', 'matcap', 'color', 'fileColor', 'gloss', 'cavity', 'facets', 'film', 'filmThick', 'flow', 'flowSpeed', 'rainbow', 'flakes', 'glint', 'crude', 'crudeDrips', 'crudeSheen'),
    g('light, skin, shatter', 'lightAngle', 'lightHeight', 'light', 'ambient', 'skin', 'skinMode', 'tile', 'scroll', 'breakOn', 'shatter', 'broken', 'throw', 'scatter', 'shardSpin', 'gather', 'gravity', 'drift', 'crumble', 'dust', 'dustAt', 'dustSize', 'shatterNow')
  ],
  // Grid Mesh : what it is and how it is drawn and moves · what deforms it (the noise,
  // the sound) and what it wears and how its pieces pile up · its material and lights,
  // then what it hands on (three columns of 24, 22 and 24).
  'gen-gridmesh': [
    g('shape, draw, place', 'shape', 'dimX', 'dimY', 'drawMode', 'polyFront', 'polyBack', 'lineWidth', 'pointSize', 'spinAxes', 'spinSpeed', 'shapeRotX', 'shapeRotY', 'shapeRotZ', 'scaleX', 'scaleY', 'scaleZ', 'size', 'tilt', 'turn', 'roll', 'posX', 'posY', 'distance', 'lens'),
    g('noise, sound, skin, blend', 'noiseBlend', 'noiseBasis', 'noiseScale', 'noiseSize', 'noiseGrid', 'noiseX', 'noiseY', 'noiseZ', 'noiseFlip', 'noiseStill', 'noiseColor', 'autoNormals', 'audio', 'hits', 'skin', 'skinMode', 'tile', 'scroll', 'blendOn', 'blendMode', 'blendSrc', 'blendDst'),
    g('material, light, out', 'color', 'lighting', 'diffuseModel', 'roughness', 'darkness', 'toonDiffSize', 'toonDiffSmooth', 'specularModel', 'specularColor', 'shininess', 'toonSpecSize', 'toonSpecSmooth', 'emission', 'ambientColor', 'ambient', 'light1Color', 'light1Az', 'light1El', 'light2Color', 'light2Az', 'light2El', 'depthTest', 'depthOut', 'level')
  ],
  'gen-fur': [
    g('coat', 'length', 'density', 'thickness', 'clump', 'curl', 'wild', 'flow', 'lie', 'whorl', 'scale', 'drift', 'repart'),
    g('hand and wind', 'brush', 'hold', 'heal', 'groom', 'wind', 'gust', 'spring', 'audio', 'audioPart', 'lightAngle', 'lightHeight'),
    g('look', 'tip', 'root', 'skin', 'marks', 'markColor', 'markScale', 'shine', 'gloss', 'side', 'sideUse', 'ground')
  ],
  'gen-sandplate': [
    g('figure', 'order', 'tones', 'warp', 'wander', 'every', 'sync', 'glide', 'audio', 'redraw'),
    g('shake', 'drive', 'rotate', 'width', 'scatter', 'uneven', 'tilt', 'tiltAngle', 'pour', 'finger', 'reseed'),
    g('material', 'surface', 'shape', 'plate', 'ground', 'sheen', 'lightAngle', 'sand', 'grains', 'grainSize', 'sparkle', 'side')
  ],
  'gen-lattice': [
    g('points', 'form', 'count', 'size', 'irregular', 'evolve', 'vary', 'jitter', 'ink', 'ground'),
    g('camera', 'tilt', 'turn', 'height', 'lens', 'fly', 'spin', 'streak', 'fog'),
    g('well', 'well', 'reach', 'ripple', 'rings', 'pace', 'swell', 'audio', 'side')
  ],
  lowercase: [
    g('figure', 'figure', 'cells', 'density', 'split', 'seed', 'side'),
    g('clock', 'rate', 'gate', 'audio', 'quant', 'hold', 'smear'),
    g('deal', 'jump', 'scroll', 'shear', 'flip'),
    g('color', 'ink', 'ground', 'accentAmt', 'accent', 'accentEvery', 'halo')
  ],
  'gen-text': [
    g('type', 'font', 'weight', 'size', 'spacing', 'stretch', 'color'),
    g('place', 'posX', 'posY', 'angle', 'fit'),
    g('motion', 'lines', 'line', 'reveal', 'scroll', 'drift')
  ],
  'direct-marks': [
    g('marks', 'markType', 'density', 'weight', 'angle'),
    g('blink', 'gate', 'rate', 'audio'),
    g('hand', 'jitter', 'boil', 'fps', 'seed'),
    g('color', 'ink', 'paper')
  ],
  // The organic family : what grows, how it looks, and always last the same
  // LIGHT column (relief, light angle).
  'gen-physarum': [
    g('growth', 'rate', 'scale', 'shape', 'zoom', 'reseed'),
    g('agents', 'agents', 'speed', 'sensor', 'sensorAngle', 'turn', 'wobble'),
    g('trail', 'deposit', 'decay', 'diffuse', 'contrast', 'glow'),
    g('light', 'tint', 'ground', 'relief', 'lightAngle')
  ],
  // Noise : what the field is · how it is shaped into a matte · how it moves
  noise: [
    g('field', 'kind', 'scale', 'octaves', 'rough', 'seed', 'seamless', 'field'),
    g('matte', 'contrast', 'level', 'steps', 'focus', 'invert', 'key', 'tint'),
    g('motion', 'drift', 'angle', 'evolve', 'sync', 'glide')
  ],
  'gen-fluid': [
    g('sources', 'kind', 'sources', 'flow', 'size', 'wander', 'stir', 'clear'),
    g('motion', 'rate', 'swirl', 'buoyancy', 'viscosity', 'fade', 'detail'),
    g('light', 'colorA', 'colorB', 'ground', 'glow', 'relief', 'lightAngle')
  ],
  // Reaction : the mode, the Gray-Scott pattern and its life · the multi-scale
  // turing scales and what they hear · the view · color and light (8, 8, 4, 7)
  reaction: [
    g('pattern', 'mode', 'feed', 'kill', 'seed', 'scale', 'rate', 'reseed', 'push'),
    g('scales', 'scales', 'spread', 'inhibit', 'step', 'symmetry', 'fineSymmetry', 'audio', 'audioBands'),
    g('view', 'zoom', 'panX', 'panY', 'rotate'),
    g('color and light', 'palette', 'tint', 'color2', 'ground', 'sharp', 'relief', 'lightAngle')
  ],
  'gen-veins': [
    g('form', 'kind', 'density', 'thickness'),
    g('growth', 'rate', 'cycle', 'reseed'),
    g('color', 'veinColor', 'blade', 'bladeAmt', 'ground'),
    g('light', 'relief', 'lightAngle')
  ],
  colony: [
    g('growth', 'kind', 'growth', 'colonies', 'grain'),
    g('life', 'bare', 'maturing', 'cycle', 'regrow'),
    g('light', 'palette', 'ground', 'relief', 'lightAngle')
  ],
  mycelium: [
    g('growth', 'rate', 'front', 'reseed'),
    g('form', 'scale', 'width', 'density'),
    g('color', 'tint', 'ground'),
    g('light', 'relief', 'lightAngle')
  ],
  'dye-field': [
    g('flow', 'rate', 'warp', 'pool'),
    g('form', 'scale', 'density', 'grain'),
    g('color', 'pigment', 'base'),
    g('light', 'relief', 'lightAngle')
  ],
  scan: [
    g('surface', 'material', 'colour', 'weather'),
    g('layout', 'scale', 'rotate', 'tiling'),
    g('motion', 'drift', 'driftAngle'),
    g('light', 'relief', 'lightAngle')
  ],
  // ── Nodes ──
  'node-feedback': [
    g('loop', 'feedback', 'gain', 'blend', 'couple', 'couple2', 'agc', 'noise', 'clear'),
    g('motion', 'zoom', 'rotate', 'driftX', 'driftY', 'warp', 'pivot', 'placement'),
    g('trails', 'blur', 'hue', 'hueCurve', 'sat', 'delayMix', 'delay', 'rgbDelay', 'route'),
    g('key', 'keyMode', 'keyThresh', 'keySoft', 'border', 'borderHue')
  ],
  // Silhouette (effect) : how the people are found · how they look · how it lands
  // Drape : the sheet · what moves it · how it looks
  'node-drape': [
    g('sheet', 'mode', 'size', 'crumple', 'stiffness', 'damping', 'grab'),
    g('forces', 'gravity', 'wind', 'gust', 'audio', 'people', 'poke', 'reset'),
    g('look', 'material', 'color', 'sheen', 'folds', 'rainbow', 'flakes', 'glint', 'lightAngle', 'lightHeight', 'tilt', 'behind')
  ],
  // Gooey : the goo · what warms it · how the heat lives and its rim
  'node-gooey': [
    g('goo', 'blur', 'threshold', 'softness', 'fill', 'key', 'outside', 'invert', 'mix'),
    g('heat from', 'mode', 'hand', 'people', 'hits', 'wander', 'size'),
    g('heat', 'rise', 'hold', 'decay', 'dissolve', 'halo', 'haloWidth', 'clear')
  ],
  // Touch : the touch · how it moves and looks · what fires it
  'node-touch': [
    g('touch', 'mode', 'size', 'strength', 'follow', 'soft', 'mix'),
    g('motion and look', 'fade', 'spring', 'speed', 'width', 'shade', 'split', 'clear'),
    g('fired by', 'fire', 'fireAt', 'audio', 'people', 'wander', 'press', 'point')
  ],
  // Slick : where the oil comes from · how it spreads and goes · how it looks
  'node-slick': [
    g('spills', 'seep', 'size', 'beat', 'audio', 'spill', 'spillAt', 'press', 'point'),
    g('spread', 'tide', 'tideFrom', 'coverage', 'spread', 'fingers', 'current', 'motion', 'drips', 'recede', 'clean'),
    g('look', 'thickness', 'opacity', 'sheen', 'gloss', 'relief', 'color', 'lightAngle', 'lightHeight', 'stain', 'mix')
  ],
  // Ripple : the water · what stirs it · how it looks
  'node-ripple': [
    g('water', 'rain', 'dropSize', 'motion', 'speed', 'calm', 'edges', 'still'),
    g('stirred by', 'audio', 'people', 'wander', 'stone', 'stoneAt', 'follow', 'press', 'point'),
    g('by band', 'byBand', 'bandSpread', 'bandColor', 'lowColor', 'midColor', 'highColor'),
    g('look', 'refract', 'split', 'shade', 'lightAngle', 'tint', 'deep', 'mix')
  ],
  'node-inflate': [
    g('shape', 'from', 'threshold', 'puff', 'round', 'volume', 'mix'),
    g('material', 'material', 'keep', 'tint', 'gloss', 'film', 'filmThick', 'rainbow', 'flakes', 'glint', 'dispersion', 'rim', 'cavity'),
    g('light and flow', 'shadow', 'lightAngle', 'lightHeight', 'orbit', 'flow', 'flowSpeed', 'bands', 'split', 'ripple')
  ],
  // Time Glitch : the memory · the damage · where it lands (three balanced columns)
  'fx-time-glitch': [
    g('time', 'time', 'mode', 'drift', 'clear', 'amount'),
    g('damage', 'chaos', 'rate', 'sync', 'blocks', 'shift', 'audio'),
    g('where', 'inside', 'after', 'split', 'crush', 'burst', 'burstLen')
  ],
  // Break : the hit · the cracks · the pieces and their light
  'fx-break': [
    g('hit', 'impact', 'every', 'sync', 'scatter', 'hitX', 'hitY'),
    g('cracks', 'shards', 'rings', 'wander', 'broken', 'force', 'bevel'),
    g('pieces', 'after', 'time', 'tilt', 'refract', 'light', 'behind', 'amount')
  ],
  // Painted Frames : the drawing · the paint · the marks · the film
  'fx-painted-frames': [
    g('drawing', 'rate', 'change', 'cover', 'leader', 'rests', 'stepPrint', 'seed'),
    g('paint', 'blots', 'size', 'density', 'rims', 'smear', 'dyes', 'dye'),
    g('marks', 'dust', 'pressed', 'audio', 'brushX', 'brushY'),
    g('film', 'mirror', 'closedEye', 'amount')
  ],
  // Droste : the spiral · its flight
  'fx-droste': [
    g('spiral', 'scale', 'strands', 'arms', 'shape', 'edge', 'amount'),
    g('flight', 'zoom', 'spin', 'twist', 'depth', 'cx', 'cy')
  ],
  // Glass : the pane · the light
  'fx-glass': [
    g('pane', 'pattern', 'scale', 'angle', 'depth', 'dispersion', 'frost'),
    g('lenses', 'columns', 'rows', 'squircle', 'gap', 'magnify', 'lensVary'),
    g('light', 'shine', 'seams', 'lightAngle', 'tint'),
    g('motion', 'drift', 'evolve')
  ],
  'fx-rain-pane': [
    g('rain', 'drops', 'size', 'slide', 'trails'),
    g('glass', 'fog', 'bend', 'shine', 'tint')
  ],
  // Print : the screen · the inks
  'fx-dither': [
    g('screen', 'pattern', 'levels', 'scale', 'angle', 'boil'),
    g('color', 'color', 'ink', 'paper', 'amount')
  ],
  'fx-halftone': [
    g('screen', 'mode', 'cell', 'angle', 'shape', 'gain', 'soft', 'grit'),
    g('inks', 'ink', 'ink2', 'paper', 'misreg', 'amount')
  ],
  'fx-riso': [
    g('inks', 'inks', 'ink1', 'ink2', 'ink3', 'paper', 'contrast', 'amount'),
    g('print', 'screen', 'cell', 'misreg', 'drift', 'seed', 'starve', 'tooth')
  ],
  'fx-thinfilm': [
    g('film', 'thickness', 'follow', 'lean', 'ior', 'keep'),
    g('currents', 'swirl', 'scale', 'rate', 'amount')
  ],
  'node-silhouette': [
    g('find', 'people', 'detail', 'smooth', 'sync'),
    g('look', 'mode', 'threshold', 'softness', 'color', 'shade'),
    g('out', 'trail', 'trailColor', 'over', 'mix')
  ],
  'node-codecmosh': [
    g('mosh', 'mosh', 'clean', 'cuts', 'pulse', 'refresh'),
    g('damage', 'bloom', 'drop', 'motionFrom'),
    g('codec', 'quality', 'size', 'mix')
  ],
  // Field Store : what it does · where it writes · when · the store itself
  'node-fieldstore': [
    g('mode', 'mode', 'show', 'hue', 'drift', 'mix'),
    g('key', 'key', 'threshold', 'invert'),
    g('clock', 'clock', 'every', 'grab', 'clear'),
    g('store', 'size', 'bits', 'slideX', 'slideY', 'keep')
  ],
  'node-datamosh': [
    g('mosh', 'mode', 'decay', 'refresh', 'residual', 'reseed', 'manifest', 'moshGate'),
    g('motion', 'motion', 'thresh', 'swirl', 'edgeRepel', 'flowInvert', 'sidechainFlow', 'flowRes'),
    g('texture', 'block', 'bleed', 'resharp'),
    g('bursts', 'trig', 'pulse', 'autoBloom', 'cutSense', 'actant', 'actantTrig', 'actantRate', 'actantLife')
  ],
  // the field effects : how it lands on the picture · what the picture does to
  // it · how it grows (the organic light rides with the look : a fourth column of
  // two wrapped under the others and left a blank band)
  'node-reaction': [
    g('look', 'look', 'amount', 'mix', 'ink', 'sharp', 'relief', 'lightAngle'),
    g('steer', 'steer', 'bias', 'feed', 'kill', 'follow'),
    g('growth', 'plant', 'plantFrom', 'seed', 'scale', 'rate', 'reseed')
  ],
  'node-fluid': [
    g('push', 'motion', 'rise', 'churn', 'swirl'),
    g('water', 'viscosity', 'detail', 'rate', 'stir'),
    g('picture', 'memory', 'keep', 'mix', 'clear')
  ],
  'node-ibfv': [
    g('trails', 'flow', 'inject', 'speed', 'clear'),
    g('motion', 'field', 'motion', 'push', 'angle', 'swirl', 'swirlX', 'swirlY'),
    g('grain', 'scale', 'scan', 'dye', 'ground', 'mix')
  ],
  // the Collage's own dials, in the Collage's columns
  'node-autocutter': [
    g('pieces', 'shape', 'cuts', 'rotate', 'slip', 'mask'),
    g('edges', 'gap', 'torn', 'contour', 'curve'),
    g('recut', 'trig', 'rate', 'xfade', 'mix')
  ],
  'node-mosaique': [
    g('pieces', 'tile', 'shape', 'irregular', 'drift', 'melt'),
    g('match', 'corpus', 'structure', 'orient', 'stick', 'jitter'),
    g('color', 'correct', 'gain', 'mix')
  ],
  'node-transfert': [
    g('transfer', 'mode', 'amount', 'flowScale', 'invert', 'channelSpread'),
    g('motion', 'inertie', 'flowBlur', 'magnitudeGamma', 'flowRes'),
    g('trail', 'taps', 'falloff', 'bidirectional')
  ],
  // ── FX ──
  'fx-perspective': [
    g('view', 'tilt', 'turn', 'roll', 'lens', 'zoom'),
    g('place', 'posX', 'posY', 'repeat', 'travel', 'drift'),
    g('surface', 'bend', 'wave', 'waves', 'waveRate', 'axis'),
    g('depth', 'fog', 'shade', 'soften')
  ],
  // the frame-store tricks : when it grabs · what the pattern is · how it moves;
  // what stamps and how long it shows · how the palette turns · its colors; how
  // the store is zoomed · where it reads · what the store is
  'fx-shatter': [
    g('clock', 'rate', 'sync', 'grab'),
    g('pattern', 'pattern', 'scale', 'density'),
    g('motion', 'flip', 'slide', 'wet')
  ],
  'fx-crawl': [
    g('history', 'threshold', 'fade', 'clear', 'ground', 'wet'),
    g('crawl', 'band', 'cycle', 'steps', 'palette', 'stops'),
    g('colors', 'colorA', 'colorB', 'colorC', 'colorD', 'colorE')
  ],
  // Colorize : how a level is picked · how the table turns (its sixteen colors
  // are the strip above the columns, ColorTableStrip)
  'fx-colorize': [
    g('map', 'mapping', 'depth', 'levels', 'soft', 'rampSpace'),
    g('turn', 'rotate', 'cycle', 'turns', 'settle')
  ],
  'fx-store-zoom': [
    g('zoom', 'zoom', 'stretch', 'magnify', 'mirror'),
    g('place', 'panX', 'panY', 'scrollX', 'scrollY'),
    g('store', 'lines', 'wide', 'wet')
  ],
  'fx-transform': [
    g('frame', 'zoom', 'posX', 'posY', 'rotate', 'wrap', 'slide', 'glide'),
    g('mask', 'shape', 'cropUp', 'cropDown', 'cropLeft', 'cropRight', 'cutout')
  ]
}

/** What a dim rule can ask about the shader's inputs. A MODULATED input is
 *  never taken as off or as any one value (its base can sit at 0 while it moves),
 *  so nothing that depends on it greys out. */
interface Dim {
  /** the base value (the default when the slot has none) */
  v: (name: string) => number
  /** at 0 and not modulated */
  zero: (name: string) => boolean
  /** a menu at one of these values (rounded) and not modulated */
  is: (name: string, ...vals: number[]) => boolean
  /** a menu at none of these values (rounded) and not modulated */
  isnt: (name: string, ...vals: number[]) => boolean
  /** at this value and not modulated */
  at: (name: string, x: number) => boolean
  /** a layer is picked in the node's first input (its sidechain : Silhouette's fill) */
  side: boolean
}
type Why = Record<string, string>
const put = (d: Why, names: string[], why: string): void => {
  for (const n of names) if (!d[n]) d[n] = why
}

/** Per shader : the inputs that do nothing in the current state, name → why
 *  (greyed out, still live : a modulator or a later change can wake them). Every
 *  rule is read off the shader's code (the audit of 2026-10-13). */
const NO_RELIEF = 'Relief is at 0 : no light to angle.'
/** One input greyed out when `on`. */
const one = (on: boolean, name: string, why: string): Why => (on ? { [name]: why } : {})
// The point sources' IRREGULAR (lib/blob.glsl) : EVOLVE morphs shapes that only exist above 0.
const NO_SHAPE = 'Irregular is at 0 : the points are round, there is no shape to evolve.'
const DIMS: Record<string, (q: Dim) => Why> = {
  // one flat color, or the gradient's three stops : never both
  'solid-color': ({ zero, is }) => {
    const d: Why = {}
    if (zero('gradient')) put(d, ['colA', 'colB', 'colC', 'angle', 'midpoint', 'dither', 'rampSpace'], 'Gradient is off : the one flat color (color) fills the frame.')
    else if (is('gradient', 1)) put(d, ['color'], 'Gradient is on : colA, colB and colC paint it.')
    return d
  },
  // Light Dots : the one color only on one color
  'light-dots': ({ isnt }) => {
    const d: Why = {}
    if (isnt('colors', 3)) d.tint = 'COLORS is not on one color.'
    return d
  },
  // Scratched Words : the dye only on painted dye; cover on dye or the picture
  'gen-scratchwords': ({ is, isnt }) => {
    const d: Why = {}
    if (is('ground', 0) || is('ground', 1)) d.cover = 'GROUND is film : COVER works on painted dye or the picture.'
    if (isnt('ground', 2)) d.dye = 'GROUND is not painted dye.'
    return d
  },
  // Fingernail : the angle only counts when the marks go one way
  'fingernail': ({ zero }) => {
    const d: Why = {}
    if (zero('direction')) d.angle = 'ONE WAY is at 0 : the marks run every way.'
    return d
  },
  // Thick Paint : the one color only on one color; gloss is a surface light's
  'thick-paint': ({ isnt, is }) => {
    const d: Why = {}
    if (isnt('paints', 5)) d.color = 'PAINTS is not on one color : the colors come from the set picked.'
    if (is('light', 0)) d.gloss = 'The light is through the film : gloss shows only with a light on the surface.'
    return d
  },
  // Painted Frames : the one dye only paints on one dye
  'fx-painted-frames': ({ isnt }) => {
    const d: Why = {}
    if (isnt('dyes', 4)) d.dye = 'DYES is not on one dye : the dyes come from the set picked.'
    return d
  },
  // Fluctuations : the gap, its angle and its pull belong to the plates
  'gen-fluctuations': ({ zero }) => {
    const d: Why = {}
    if (zero('plates')) put(d, ['gap', 'angle', 'pull'], 'The plates are out : bring them in with plates.')
    return d
  },
  // Parametric (engine/ParametricSource.ts) : the ring's three controls draw only the ring
  'gen-parametric': ({ isnt, is }) => {
    const d: Why = {}
    if (isnt('mode', 4)) put(d, ['radius', 'thickness', 'mirror'], 'Only the ring mode is drawn round a circle.')
    if (is('mono', 1)) put(d, ['color'], 'Mono is on : it draws in white.')
    return d
  },
  // Silhouette (engine/SilhouetteSource.ts) : the shadow color only colors SHADOW;
  // the trail color only tints the MATTE's echoes, so it needs a trail.
  'gen-silhouette': ({ zero, isnt }) => {
    const d: Why = {}
    if (isnt('mode', 2)) d.color = 'Only the shadow mode is drawn in the shadow color.'
    if (isnt('mode', 1)) d.trailColor = 'Only the matte mode colors its echoes : the other modes keep the look the body had.'
    else if (zero('trail')) d.trailColor = 'Trail is at 0 : the matte leaves no echoes to color.'
    return d
  },
  'node-silhouette': ({ zero, is, isnt, side }) => {
    const d: Why = {}
    if (!side) d.shade = 'No fill is picked : shade lights the fill, there is none.'
    else if (is('mode', 1)) d.shade = 'The matte is white people on black : the fill is not drawn.'
    if (isnt('mode', 2)) d.color = side ? 'Only the shadow mode tints the fill with the shadow color.' : 'Only the shadow mode is drawn in the shadow color.'
    if (isnt('mode', 1)) d.trailColor = 'Only the matte mode colors its echoes : the other modes keep the look the people had.'
    else if (zero('trail')) d.trailColor = 'Trail is at 0 : the matte leaves no echoes to color.'
    if (is('mode', 1)) d.over = 'The matte is opaque : nothing of the picture shows under it.'
    return d
  },
  'gen-collage': ({ zero, isnt }) => {
    const d: Why = {}
    if (!zero('contour')) return d
    d.curve = 'Contour is at 0 : there is no curve to lengthen.'
    // (warp bends a cut-up's films too, through the same mode)
    if (zero('warp') || isnt('shape', 0)) d.contourMode = 'Contour is at 0 : nothing is warped.'
    return d
  },
  // Marbling (engine/marbleWorker.ts) : the currents, the comb and the swirl all
  // run on EVOLVE; SYNC only times AUTO; COLORS takes the first N colors.
  // Automata : the traces' settings need traces; the dots need the dot look or morph
  'gen-automata': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (zero('traces') && zero('frame')) put(d, ['length', 'bundle', 'turns', 'pad', 'line', 'signal'], 'Traces and frames are at 0 : there is no trace.')
    else if (zero('traces')) put(d, ['length', 'bundle', 'turns'], 'Traces is at 0 : only the frames are drawn.')
    if (isnt('look', 2) && isnt('morph', 2)) put(d, ['dots', 'dotSize'], 'Neither the look nor the morph is dots.')
    if (zero('rate')) put(d, ['sync'], 'New glyphs / s is at 0 : nothing is written by itself.')
    if (zero('vary')) put(d, ['varyBy'], 'Vary is at 0 : every glyph follows the same settings.')
    if (zero('steps')) put(d, ['birth', 'survive'], 'Smoothing is at 0 : the raw noise is kept.')
    if (is('symmetry', 0)) put(d, ['split'], 'Symmetry is none : there is no mirror line to split along.')
    if (is('ground', 0)) put(d, ['paper'], 'Paper opacity is at 0.')
    return d
  },
  // One Line : the boil rate needs a tremble; the second ink needs a gradient;
  // travel moves the start of a line that is not whole
  'gen-oneline': ({ zero, is }) => {
    const d: Why = {}
    if (zero('tremble') && zero('audioTremble')) put(d, ['boil'], 'Tremble is at 0 : nothing shakes.')
    if (zero('gradient')) put(d, ['ink2'], 'Ink gradient is at 0 : the line is all the first ink.')
    if (is('amount', 1) && zero('audioDraw')) put(d, ['travel'], 'Drawn is whole : the line has no start to move.')
    return d
  },
  'gen-specimen': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (is('read', 1)) put(d, ['sample', 'scan', 'next', 'every', 'fade'], 'Read is another layer : the bank is set aside.')
    if (is('fill', 0)) put(d, ['tile', 'spread', 'turn', 'life', 'density', 'seed', 'reshuffle'], 'Fill is the window itself : no tiles, patches or grains.')
    else {
      if (is('fill', 1) || is('fill', 2)) put(d, ['spread', 'turn', 'seed', 'reshuffle'], 'Tiles repeat the window as it is.')
      if (isnt('fill', 4)) put(d, ['life', 'density'], 'Fill is not grains.')
    }
    if (is('travel', 0)) put(d, ['pace', 'hop', 'sync'], 'Travel is still : the window stays where it is put.')
    else if (isnt('travel', 4)) put(d, ['hop', 'sync'], 'Travel is not hop.')
    else if (isnt('sync', 0)) put(d, ['hop'], 'Hops follow the beat (hop sync).')
    if (zero('flow')) put(d, ['along', 'downhill', 'swirl', 'eddy'], 'Flow is at 0 : only the arrows drawn move the surface.')
    else if (zero('swirl')) put(d, ['eddy'], 'Swirl is at 0.')
    if (zero('speed')) put(d, ['loop', 'evolve'], 'Flow speed is at 0 : nothing flows.')
    // (reach still shapes the arrows already drawn : never grayed for the mask tool)
    if (is('draw', 0)) put(d, ['brush'], 'The pointer draws arrows, not the mask.')
    if (zero('relief')) put(d, ['lightAngle', 'lightHeight', 'orbit'], 'Relief is at 0 : the surface is not lit.')
    return d
  },
  // Hyperspace : SPIN scales every plane; a 4D object has no v or sixth axis
  'gen-hyperspace': ({ zero, is }) => {
    const d: Why = {}
    if (zero('spin')) put(d, ['xy', 'xz', 'yz', 'xw', 'yw', 'zw', 'xv', 'yv', 'zv', 'wv', 'sixth', 'audio'], 'Spin is at 0 : no plane turns.')
    else if (is('shape', 3) || is('shape', 4) || is('shape', 5) || is('shape', 6)) put(d, ['xv', 'yv', 'zv', 'wv', 'sixth'], 'A four-dimensional object : it has no v or sixth axis to turn through.')
    if (zero('vertices')) put(d, ['dot'], 'Vertices is at 0.')
    if (zero('echo')) put(d, ['echoGap'], 'Echoes is at 0.')
    if (is('project', 2)) put(d, ['lens'], 'The flat projection has no lens.')
    return d
  },
  // Folding Chain : the stretches' settings need stretches
  'gen-foldchain': ({ zero }) => {
    const d: Why = {}
    if (zero('active')) put(d, ['activeLen', 'activeSpeed', 'audio'], 'Active stretches is at 0 (a flare sweep still runs).')
    if (zero('speed')) put(d, ['heat', 'audioHeat', 'stiffness', 'pull'], 'Speed is at 0 : the chain is still.')
    return d
  },
  'gen-stamp': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (zero('notes')) put(d, ['channel'], 'MIDI notes is off.')
    if (zero('auto')) put(d, ['sync'], 'Auto stamps is at 0 : nothing lands by itself.')
    if (isnt('place', 4)) put(d, ['grid'], 'Place is not the grid.')
    if (is('picture', 0)) put(d, ['tint'], 'Picture is a shape : it is the color already.')
    else if (zero('tint')) put(d, ['hueVary'], 'Tint is at 0 : the picture keeps its own colors.')
    if (zero('fall')) put(d, ['floor'], 'Fall is at 0 : nothing falls.')
    return d
  },
  'gen-marble': ({ zero, is }) => {
    const d: Why = {}
    if (zero('evolve')) put(d, ['currents', 'swirl', 'comb', 'spacing', 'angle'], 'Evolve is at 0 : the water is still.')
    if (zero('comb')) put(d, ['spacing', 'angle'], 'Comb is at 0 : no comb is raked across.')
    if (zero('auto')) put(d, ['sync'], 'Auto drops is at 0 : no drop lands by itself.')
    for (let n = 2; n <= 5; n++) {
      if (is('count', n)) {
        const off = ['color3', 'color4', 'color5', 'color6'].slice(n - 2)
        put(d, off, `Colors is ${n} : only the first ${n} colors are dropped.`)
      }
    }
    return d
  },
  'gen-relief': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (is('draw', 0)) put(d, ['rate', 'speed', 'curve', 'length'], 'It only draws by hand.')
    if (isnt('draw', 1)) put(d, ['curve', 'length'], 'Only the wandering strokes curve and end.')
    if (isnt('draw', 3)) put(d, ['sens'], 'Only following the moving things has something to sense.')
    if (is('draw', 3)) put(d, ['rate', 'speed'], 'Following the moving things : they set the pace.')
    if (isnt('brush', 5)) put(d, ['ribs', 'dash'], 'Only the ribbed metal has ribs and dashes.')
    if (isnt('brush', 6)) put(d, ['broken'], 'Only the ink breaks.')
    if (isnt('sideUse', 2)) put(d, ['dispersion', 'rim'], 'Only the glass (sidechain as glass) splits color and has a rim.')
    if (isnt('mirror', 4)) put(d, ['fold'], 'Only the mirror around has copies to count.')
    if (zero('edge')) put(d, ['edgeColor'], 'Edge glow is at 0.')
    if (zero('side')) put(d, ['sideUse'], 'Sidechain is at 0.')
    if (zero('groundOp')) put(d, ['ground'], 'Ground opacity is at 0.')
    if (zero('flow')) put(d, ['flowSpeed', 'bands', 'split', 'ripple'], 'Flowing is at 0.')
    return d
  },
  // Dividing Cells (engine/CellsSource.ts) : the line has no sheet to draw, x-ray no light
  'gen-cells': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('form', 1)) put(d, ['flat'], 'Only the membrane (a line) is kept flat.')
    if (is('form', 1)) put(d, ['look'], 'The membrane is always drawn as a tube of balls.')
    if (is('cycle', 1)) put(d, ['hold'], 'When full it holds for good.')
    if (is('material', 3)) put(d, ['shadow', 'rim', 'look'], 'X-ray adds up the cells : no light, no shadow.')
    return d
  },
  // Diffusion (engine/DiffusionSource.ts) : each source of curves reads its own controls
  'gen-diffuse': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (is('curves', 0) || is('curves', 4)) put(d, ['count', 'reseed'], 'Only the wandering curves are counted (they also stand in while the people or the moving things give none).')
    if (isnt('curves', 2)) put(d, ['people'], 'Only the people are counted.')
    if (isnt('curves', 3)) put(d, ['sens', 'trail'], 'Only the moving things are sensed and leave paths.')
    if (isnt('curves', 4)) put(d, ['levels'], 'Only the contours have levels.')
    if (is('curves', 0) || is('curves', 1)) put(d, ['picture'], 'Only curves found in the sidechain layer take its colors.')
    if (isnt('tool', 2)) put(d, ['bend'], 'Only the arc bends.')
    if (zero('groundOp')) put(d, ['ground'], 'Ground opacity is at 0.')
    return d
  },
  // Time Glitch : with no damage inside or after, the clock and the damage
  // controls have nothing to hit (the audio's share is scaled by them too)
  'fx-time-glitch': ({ zero, isnt }) => {
    const d: Why = {}
    if (isnt('sync', 0)) d.rate = 'Sync is on : the tempo sets the pace.'
    if (zero('inside') && zero('after')) put(d, ['chaos', 'rate', 'sync', 'blocks', 'shift', 'split', 'crush', 'burst', 'burstLen', 'audio'], 'Inside and after are at 0 : no damage is dealt.')
    return d
  },
  'fx-break': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('sync', 0)) d.every = 'Sync is on : the tempo sets when it breaks by itself.'
    else if (zero('every')) d.scatter = 'Every is at 0 and sync is free : it only breaks when hit, right on the point.'
    if (is('after', 0)) d.time = 'Hold : the pieces stay cracked until the next hit.'
    return d
  },
  'fx-key': ({ isnt }) => {
    const d: Why = {}
    if (isnt('mode', 0)) put(d, ['color', 'despill'], 'Only the color mode keys a color and takes its cast off.')
    if (isnt('mode', 3)) d.channel = 'Only the channel mode reads one channel.'
    return d
  },
  'fx-dither': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('color', 2)) put(d, ['ink', 'paper'], 'Only ink on paper uses the two colors.')
    if (isnt('pattern', 5) && isnt('pattern', 6) && isnt('pattern', 7)) put(d, ['angle'], 'Only the clustered dots, the lines and the hatch turn.')
    if (isnt('pattern', 4)) put(d, ['boil'], 'Only the white noise boils.')
    return d
  },
  'fx-halftone': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('mode', 1)) put(d, ['ink2'], 'Only two inks has a second ink.')
    if (is('mode', 2) || is('mode', 3)) put(d, ['ink'], 'CMYK prints its own process inks; the color dots are the picture\'s.')
    if (is('mode', 3)) put(d, ['paper'], 'The color dots sit on black.')
    if (is('mode', 0) || is('mode', 3)) put(d, ['misreg'], 'One plate : nothing to slip apart.')
    return d
  },
  'fx-riso': ({ isnt }) => {
    const d: Why = {}
    if (isnt('inks', 3)) put(d, ['ink3'], 'Two inks : the third is not printed.')
    return d
  },
  'node-drape': ({ is, isnt }) => {
    const d: Why = {}
    if (is('mode', 2)) put(d, ['gravity'], 'Float has no gravity : the sheet drifts and comes back.')
    if (isnt('material', 0) && isnt('material', 1)) put(d, ['sheen'], 'Sheen is the cloth\'s : plastic, chrome and foil shine their own way.')
    if (isnt('material', 4)) put(d, ['rainbow', 'flakes', 'glint'], 'Only the foil has a rainbow, flakes and glints.')
    return d
  },
  'node-gooey': ({ is, zero }) => {
    const d: Why = {}
    if (is('mode', 0)) {
      put(d, ['hand', 'people', 'hits', 'wander', 'size', 'rise', 'hold', 'decay', 'dissolve', 'clear', 'halo', 'haloWidth'], 'Melt is EVERYWHERE : the whole picture melts, nothing is warmed.')
      return d
    }
    if (zero('haloWidth')) put(d, ['halo'], 'Halo width is at 0 : no rim is painted.')
    return d
  },
  'node-touch': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('mode', 0)) put(d, ['speed', 'width'], 'Only the rings travel.')
    if (is('mode', 0)) put(d, ['fade', 'spring', 'soft'], 'Rings travel out and die away by themselves : nothing is pushed to come back.')
    if (is('mode', 4)) put(d, ['spring', 'soft'], 'A lens is drawn fresh each frame : nothing is pushed to spring back (FADE is how fast it closes).')
    if (isnt('fireAt', 1) && zero('press')) put(d, ['point'], 'Nothing uses the point : fire at the point, or press it.')
    return d
  },
  'node-slick': ({ zero, isnt }) => {
    const d: Why = {}
    if (isnt('spillAt', 1) && zero('press')) put(d, ['point'], 'Nothing uses the point : spill at the point, or pour at it.')
    if (zero('tide')) put(d, ['tideFrom'], 'Tide is at 0 : no tide comes in.')
    return d
  },
  'node-ripple': ({ zero, isnt }) => {
    const d: Why = {}
    if (isnt('stoneAt', 1) && zero('press')) put(d, ['point'], 'Nothing uses the point : drop the stone at the point, or press it.')
    if (zero('refract')) put(d, ['split'], 'Refraction is at 0 : nothing is bent to split.')
    if (zero('deep')) put(d, ['tint'], 'Water depth is at 0 : the water has no color.')
    if (zero('audio')) put(d, ['byBand', 'bandSpread', 'bandColor', 'lowColor', 'midColor', 'highColor'], 'Sound hits is at 0 : no hit drops a stone.')
    if (zero('byBand')) put(d, ['bandSpread', 'bandColor', 'lowColor', 'midColor', 'highColor'], 'Hits by band is off : each hit drops one stone where STONE AT says.')
    if (zero('bandColor')) put(d, ['lowColor', 'midColor', 'highColor'], 'Band colors is at 0 : the rings keep the water as it is.')
    return d
  },
  'node-inflate': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (zero('film') && isnt('material', 4)) put(d, ['filmThick'], 'No film : oil film is at 0 and the material is not soap film.')
    if (zero('flow')) put(d, ['flowSpeed', 'bands', 'split', 'ripple'], 'Flowing is at 0.')
    if (is('material', 0)) put(d, ['flow', 'flowSpeed', 'bands', 'split', 'ripple'], 'Clay has no reflection to flow.')
    if (isnt('material', 6)) put(d, ['rainbow', 'flakes', 'glint'], 'Only the foil has a rainbow, flakes and glints.')
    if (isnt('material', 5)) put(d, ['dispersion', 'rim'], 'Only the glass splits color and has a rim.')
    return d
  },
  // Terrain : its own land or a picture (the sidechain), what each one reads.
  'gen-terrain': ({ zero, side, is }) => {
    const d: Why = {}
    const sound = is('raise', 3)
    if (!sound) put(d, ['soundSpeed', 'soundGain', 'surge'], 'Raised by the sound only.')
    if (sound) put(d, ['own', 'scale'], 'The sound raises the land.')
    else if (side) put(d, ['own', 'scale'], 'A layer is picked as the sidechain : the land is that picture.')
    if (side || sound) { if (zero('rough')) put(d, ['evolve'], 'The land is a picture or the sound and rock is at 0 : nothing of its own evolves.') }
    if (sound) put(d, ['settle'], 'The land the sound laid down only travels : it follows nothing.')
    // (RAISED BY stays open with no sidechain : the sound needs no layer)
    if (!side) put(d, sound ? ['colorMix'] : ['settle', 'colorMix'], 'No layer is picked as the sidechain : the land is colored by the ramp.')
    if (side && zero('colorMix')) put(d, ['palette'], 'Picture to ramp is at 0 : the land wears the picture\'s colors only.')
    if (zero('terraces')) put(d, ['sharp'], 'Terraces is at 0 : the land is smooth.')
    if (zero('contours')) put(d, ['lineWidth', 'lineColor'], 'Contour lines is at 0.')
    if (zero('water')) put(d, ['waterColor', 'mirror', 'ripple', 'slick', 'slickSpread'], 'Water level is at 0 : no lake.')
    else if (zero('slick')) put(d, ['slickSpread'], 'Oil on the water is at 0 : the lake is clean.')
    if (zero('sway')) put(d, ['swayRate'], 'Sway is at 0.')
    if (zero('handAmount')) put(d, ['hand', 'handSize', 'heal', 'people'], 'Hand strength is at 0 : the hand leaves no mark.')
    return d
  },
  'gen-strata': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('cloud', 4)) put(d, ['raise', 'depth', 'settle'], 'The cloud is not the picture.')
    if (zero('erode')) put(d, ['erodeFrom'], 'Erode is at 0.')
    if (zero('sections') && (is('panels', 1) || is('panelMode', 0) || is('panelMode', 1))) put(d, ['axis', 'slices', 'thick', 'between', 'sweep', 'sweepSync'], 'Sections is at 0 : nothing is cut.')
    if (zero('break')) put(d, ['breakAxis', 'blocks', 'share', 'hold', 'rebuild', 'steps', 'reveal'], 'Break is at 0 : the blocks stay in place.')
    if (zero('break') && zero('cut')) put(d, ['breakOn', 'burst'], 'Break and cut are at 0.')
    if (zero('cut')) put(d, ['cutHold'], 'Cut on a hit is at 0.')
    if (is('panels', 1)) put(d, ['panelMode', 'spread', 'gap'], 'One panel.')
    else if (is('panelMode', 1) || is('panelMode', 2)) put(d, ['spread'], 'The panels share one angle.')
    if (zero('sway')) put(d, ['swayRate'], 'Sway is at 0.')
    return d
  },
  'gen-pointcloud': ({ zero, is }) => {
    const d: Why = {}
    if (is('own', 3)) put(d, ['raise', 'depth', 'settle', 'jitter'], 'Picture is a file : the points stand in its own shape.')
    else if (zero('depth')) put(d, ['settle'], 'Depth is at 0 : the picture lies flat.')
    if (zero('scan')) put(d, ['scanPeriod', 'scanSync'], 'Scan is at 0.')
    if (!is('scanSync', 0)) put(d, ['scanPeriod'], 'The scan sweeps on the tempo.')
    if (zero('sway')) put(d, ['swayRate'], 'Sway is at 0.')
    if (zero('part') && zero('people')) put(d, ['partSize'], 'Hand parts and room people are at 0.')
    if (zero('splash')) put(d, ['splashOn'], 'Splash is at 0 : only the trigger throws.')
    if (zero('wind')) put(d, ['windAt', 'windAngle', 'windSpeed'], 'Wind is at 0.')
    return d
  },
  'node-depthscan': ({ is, isnt }) => {
    const d: Why = {}
    if (is('mode', 1)) put(d, ['period', 'sync', 'direction', 'position', 'restart', 'width', 'trail', 'brighten', 'tint', 'glow', 'line', 'enlarge', 'rest'], 'Slice only : no plane sweeps.')
    if (is('mode', 0)) put(d, ['sliceAt', 'sliceWidth', 'softness', 'outside', 'dim', 'invert'], 'Scan only : nothing is sliced.')
    if (isnt('outside', 1)) put(d, ['dim'], 'Only the dimmed outside has a level.')
    if (isnt('direction', 3)) put(d, ['position'], 'The plane sweeps by itself : by hand only.')
    if (is('direction', 3)) put(d, ['period', 'sync', 'restart'], 'By hand : the plane stands where you put it.')
    if (isnt('sync', 0)) put(d, ['period'], 'The sweep runs on the tempo.')
    return d
  },
  // Model : what each look and material reads; a file's colors need a file.
  'gen-model': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('shape', 1, 14)) put(d, ['thickness'], 'Only the torus and the knot have a tube.')
    if (is('shape', 15)) put(d, ['segments'], 'A model file is drawn as it is made.')
    if (isnt('shape', 15)) put(d, ['fileColor'], 'Shape is not on file : a built-in shape has no colors of its own.')
    if (isnt('material', 8)) put(d, ['matcap'], 'Only the matcap material reads a lit sphere.')
    if (isnt('material', 1, 2, 3, 4)) put(d, ['film'], 'The oil film is on plastic, metal, brushed metal and chrome.')
    if (zero('film') && isnt('material', 6)) put(d, ['filmThick'], 'No film : oil film is at 0 and the material is not soap film.')
    if (is('material', 0, 8, 9, 10)) put(d, ['flow'], 'This material reflects nothing to flow.')
    if (zero('flow')) put(d, ['flowSpeed'], 'Flowing is at 0.')
    if (isnt('material', 7)) put(d, ['rainbow', 'flakes', 'glint'], 'Only the foil has a rainbow, flakes and glints.')
    if (is('material', 8, 9, 10)) put(d, ['gloss', 'light', 'ambient', 'lightHeight'], 'This material is not lit by the lamp.')
    if (is('material', 9, 10)) put(d, ['lightAngle'], 'This material is not lit by the lamp.')
    if (zero('spin')) put(d, ['spinAxis'], 'Spin is at 0.')
    if (zero('wobble') && zero('audio')) put(d, ['wobbleSize', 'wobbleSpeed'], 'Wobble and audio are at 0 : nothing bends.')
    if (zero('skin')) put(d, ['skinMode', 'tile', 'scroll'], 'Picture is at 0 : it wears no skin.')
    else if (isnt('skinMode', 0)) put(d, ['tile', 'scroll'], 'Only the wrapped skin repeats and scrolls.')
    if (is('style', 0, 3)) put(d, ['lineColor', 'lineWidth', 'edgeAngle', 'hidden'], 'This look draws no lines.')
    else if (is('style', 1)) put(d, ['edgeAngle'], 'The wireframe draws every triangle.')
    if (is('style', 4)) put(d, ['hidden'], 'Solid + edges always hides what is behind.')
    if (isnt('style', 3)) put(d, ['pointSize'], 'Only the points look has points.')
    if (zero('groundOp')) put(d, ['ground'], 'Ground opacity is at 0 : no ground.')
    if (zero('shatter') && isnt('breakOn', 0)) put(d, ['breakOn'], 'Shatter is at 0 : only the trigger and broken break it.')
    if (zero('throw')) put(d, ['scatter'], 'Throw is at 0 : the shards turn in place.')
    if (zero('dust')) put(d, ['dustAt', 'dustSize'], 'Dust is at 0 : no shard turns to dust.')
    if (zero('crude')) put(d, ['crudeDrips', 'crudeSheen'], 'Crude coat is at 0 : no oil on it.')
    return d
  },
  // Grid Mesh (engine/GridMeshSource.ts) : what each draw mode makes (lines, points,
  // triangles to fill or not), the noise only with a deformation, the lighting's
  // own knobs per model, the factors only for BLEND AS factors, the skin only with a
  // layer to wear.
  'gen-gridmesh': ({ zero, is, isnt, side }) => {
    const d: Why = {}
    // tri grid, quad grid, triangles, the fans, strips, quads and polygon make triangles;
    // points makes points; lines, line strip and line loop make lines
    const triModes = isnt('drawMode', 2, 3, 4, 5)
    if (is('drawMode', 2, 3, 4, 5)) put(d, ['polyFront', 'polyBack'], 'This draw mode makes no triangles : nothing to fill.')
    if (triModes && isnt('polyFront', 1) && isnt('polyBack', 1)) put(d, ['lineWidth'], 'No lines : the draw mode makes triangles, and front and back are not on lines.')
    if (is('drawMode', 2)) put(d, ['lineWidth'], 'Points makes no lines.')
    if (is('drawMode', 3, 4, 5)) put(d, ['pointSize'], 'This draw mode makes lines, no points.')
    else if (triModes && isnt('polyFront', 2) && isnt('polyBack', 2)) put(d, ['pointSize'], 'No points : the draw mode makes triangles, and front and back are not on points.')
    if (is('spinAxes', 0)) put(d, ['spinSpeed'], 'Spin axes is on still.')
    if (zero('noiseBlend') && zero('audio'))
      put(d, ['noiseBasis', 'noiseScale', 'noiseSize', 'noiseGrid', 'noiseX', 'noiseY', 'noiseZ', 'noiseFlip', 'noiseStill', 'noiseColor', 'hits'], 'Deform and audio are at 0 : the shape is plain, no noise in it.')
    if (!side) put(d, ['skin', 'skinMode', 'tile', 'scroll'], 'No layer is picked as its skin (the sidechain menu above).')
    else if (zero('skin')) put(d, ['skinMode', 'tile', 'scroll'], 'Skin is at 0 : it wears its own color.')
    else if (isnt('skinMode', 0)) put(d, ['tile', 'scroll'], 'Only the wrapped skin repeats and scrolls.')
    if (zero('blendOn')) put(d, ['blendMode', 'blendSrc', 'blendDst'], 'Blend pieces is off : each piece covers what is under it.')
    else if (isnt('blendMode', 0)) put(d, ['blendSrc', 'blendDst'], 'Blend as is not on factors : the plain blend sets them.')
    if (zero('lighting')) {
      put(d, ['diffuseModel', 'roughness', 'darkness', 'toonDiffSize', 'toonDiffSmooth', 'specularModel', 'specularColor', 'shininess', 'toonSpecSize', 'toonSpecSmooth', 'emission', 'ambientColor', 'ambient', 'light1Color', 'light1Az', 'light1El', 'light2Color', 'light2Az', 'light2El'], 'Lit is off : its color, unlit.')
    } else {
      if (isnt('diffuseModel', 1)) put(d, ['roughness'], 'Only the rough matte has a roughness.')
      if (isnt('diffuseModel', 3)) put(d, ['darkness'], 'Only the dark rim darkens its edges.')
      if (isnt('diffuseModel', 2)) put(d, ['toonDiffSize', 'toonDiffSmooth'], 'Diffuse is not on toon.')
      if (isnt('specularModel', 2)) put(d, ['toonSpecSize', 'toonSpecSmooth'], 'Shine is not on toon.')
    }
    return d
  },
  'gen-brushes': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('draw', 1)) put(d, ['rate', 'pace', 'curve'], 'Only the wanderer has a pace and a curve.')
    if (is('draw', 0)) put(d, ['length'], 'It only paints by hand : a stroke lasts as long as the drag.')
    if (isnt('draw', 2)) put(d, ['sens'], 'Only following the moving things has something to sense.')
    if (isnt('draw', 4)) put(d, ['pen', 'penX', 'penY'], 'Only DRAWS on pen reads the pen.')
    if (is('replay', 2)) put(d, ['tail', 'hold', 'rest', 'sync', 'speed'], 'Stay : the strokes stay drawn, only their bristles move.')
    if (is('replay', 1)) put(d, ['tail'], 'Back and forth draws the whole stroke out and back.')
    if (is('brush', 2)) put(d, ['spread'], 'Only the wisps spread.')
    if (is('brush', 0)) put(d, ['spread', 'hatch', 'angle'], 'The bristle brush has no wisps to spread and no hatching.')
    if (is('brush', 1)) put(d, ['hatch', 'angle'], 'Only the crosshatch has hatching.')
    if (is('hatch', 1)) put(d, ['angle'], 'The ticks turn with the stroke.')
    if (zero('groundOp')) put(d, ['ground'], 'Ground opacity is at 0.')
    return d
  },
  'gen-fur': ({ zero, is }) => {
    const d: Why = {}
    if (zero('audio')) put(d, ['audioPart'], 'Audio is at 0 : the sound does nothing.')
    if (is('marks', 0)) put(d, ['markColor', 'markScale'], 'Marks is on none.')
    if (zero('side')) put(d, ['sideUse'], 'Sidechain is at 0.')
    if (zero('ground')) put(d, ['skin'], 'Skin opacity is at 0 : only the hairs show.')
    return d
  },
  // Sand Plate : the timer and the beat time the redraws; the tilt's angle needs a
  // tilt; a still plate leaves the width and the strays as they lie.
  'gen-sandplate': ({ zero, isnt }) => {
    const d: Why = {}
    if (isnt('sync', 0)) put(d, ['every'], 'Sync is on : the figure is redrawn on the beat.')
    if (zero('tilt')) put(d, ['tiltAngle'], 'Tilt is at 0 : the plate lies level.')
    if (zero('warp')) put(d, ['wander'], 'Warp is at 0 : the plate is perfect, there is nothing to wander.')
    if (zero('ground')) put(d, ['plate', 'sheen'], 'Plate opacity is at 0 : only the sand shows.')
    return d
  },
  'gen-lattice': ({ zero, is }) => {
    const d: Why = {}
    if (is('form', 1)) put(d, ['height'], 'A volume has no camera height.')
    if (zero('ripple')) put(d, ['rings'], 'Ripple is at 0.')
    if (zero('ripple') && zero('swell')) put(d, ['pace'], 'Ripple and swell are at 0 : nothing to pace.')
    if (zero('fly') && zero('spin')) put(d, ['streak'], 'Fly and spin are at 0 : nothing moves to streak.')
    if (zero('irregular')) put(d, ['evolve'], NO_SHAPE)
    if (!is('form', 1) && ['well', 'ripple', 'swell', 'audio', 'side'].every(zero))
      put(d, ['reach'], 'Well, ripple, swell, audio and sidechain are at 0 : nothing to reach.')
    return d
  },
  lowercase: ({ zero, is }) => {
    const d: Why = {}
    if (is('figure', 1, 2, 3, 6)) put(d, ['split'], 'This figure has no split.')
    if (is('figure', 2, 7) || (is('figure', 4) && zero('accentAmt'))) put(d, ['scroll'], 'This figure does not scroll.')
    if (is('figure', 7)) put(d, ['audio', 'side', 'accentAmt', 'accent', 'accentEvery'], 'The slab figure does not use it.')
    if (zero('accentAmt')) put(d, ['accent', 'accentEvery'], 'Accent is at 0.')
    if (is('figure', 4) && zero('audio') && zero('side') && zero('accentAmt'))
      put(d, ['jump', 'shear'], 'The rule figure only moves with audio, sidechain or accents.')
    return d
  },
  'gen-text': ({ is }) => one(is('lines', 0), 'line', 'Lines shows all of them : there is no next line.'),
  'direct-marks': ({ zero, at }) => {
    const d: Why = {}
    if (at('audio', 1)) put(d, ['gate'], 'Audio gates the marks fully.')
    if (at('gate', 1) && zero('audio')) put(d, ['rate'], 'Gate is at 1 : nothing flickers.')
    if (zero('boil')) put(d, ['fps'], 'Boil is at 0.')
    return d
  },
  'gen-physarum': ({ zero }) => one(zero('relief'), 'lightAngle', NO_RELIEF),
  'gen-fluid': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('kind', 0)) put(d, ['colorB'], 'Only ink has a second ink.')
    else if (is('sources', 0, 1)) put(d, ['colorB'], 'One source : only the first ink.')
    if (isnt('kind', 2)) put(d, ['glow'], 'Only fire glows.')
    if (is('kind', 2)) put(d, ['relief', 'lightAngle'], 'Fire has no relief.')
    if (zero('relief')) put(d, ['lightAngle'], NO_RELIEF)
    return d
  },
  // Reaction : each mode greys the other's controls; the palettes their colors
  reaction: ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('mode', 1)) put(d, ['scales', 'spread', 'inhibit', 'step', 'symmetry', 'fineSymmetry', 'palette', 'color2', 'ground', 'audio', 'audioBands', 'push'], 'Gray-Scott mode : this shapes the multi-scale turing mode.')
    else {
      put(d, ['feed', 'kill'], 'Multi-scale turing has no feed or kill : the scales make the pattern.')
      if (is('palette', 1, 4)) put(d, ['tint', 'color2', 'ground'], 'This palette has its own colors.')
      else if (is('palette', 2)) put(d, ['color2'], 'Two colors : only low and the tint.')
    }
    if (zero('relief')) put(d, ['lightAngle'], NO_RELIEF)
    return d
  },
  // Quasicrystal Tiling : the lines need outlines, the fills need fills; the colors
  // follow COLOR BY; the waves' clock is the rate or the beat
  'gen-quasi': ({ zero, is, isnt, side }) => {
    const d: Why = {}
    if (is('draw', 0)) put(d, ['line', 'lineColor', 'pulse'], 'Draw is fills : no lines.')
    if (is('draw', 1)) put(d, ['colorBy', 'shade', 'vary', 'rings', 'color1', 'color2', 'color3', 'color4'], 'Draw is outlines : the tiles show the ground.')
    else {
      if (isnt('colorBy', 2)) put(d, ['rings'], 'Only color by distance draws rings.')
      if (is('colorBy', 3) && side) put(d, ['color1', 'color2', 'color3', 'color4'], 'The sidechain layer colors the tiles.')
      else if (is('colorBy', 4)) put(d, ['color3', 'color4'], 'Two-tone : only the first two colors.')
    }
    if (zero('flash')) put(d, ['flashColor'], 'Flip flash is at 0.')
    if (isnt('sync', 0)) put(d, ['waves'], 'Wave sync is on : the beat starts the waves.')
    if (zero('wander')) put(d, ['drift'], 'Offset wander is at 0 : nothing drifts.')
    if (zero('travel')) put(d, ['heading'], 'Travel is at 0.')
    if (is('draw', 0) && zero('gap')) put(d, ['ground', 'groundOpacity'], 'Fills with no gap : the ground never shows.')
    return d
  },
  // Echo Lines : ROW reads the sidechain row; the look picks which colors draw what
  'gen-echolines': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('source', 5)) put(d, ['row'], 'Only the sidechain row source reads a row.')
    if (is('source', 0, 1, 5, 6)) put(d, ['speed', 'detail'], 'Only waves, pulses and noise move by themselves.')
    if (zero('line')) put(d, ['lineColor'], 'Line weight is at 0.')
    else if (isnt('look', 0)) put(d, ['lineColor'], 'The lines take the copies\' colors in this look.')
    return d
  },
  // Morphogen (engine/morphogenNode.ts) : the light only on the lit looks, the ink
  // only on ink; steering and planting each need their own switch on.
  'node-reaction': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('look', 1)) put(d, ['ink'], 'Only the ink look draws in the ink color.')
    if (is('look', 3, 4)) put(d, ['relief', 'lightAngle'], 'The matte and warp looks are not lit.')
    else if (is('look', 2)) put(d, ['relief'], 'Emboss : amount is the depth of the carving.')
    else if (zero('relief')) put(d, ['lightAngle'], NO_RELIEF)
    if (is('steer', 2)) put(d, ['bias'], 'Steered by nothing : feed and kill are the same everywhere.')
    else if (zero('bias')) put(d, ['steer'], 'Dark / light is at 0 : the picture does not push feed and kill.')
    if (zero('plant')) put(d, ['plantFrom'], 'Plant is at 0 : the picture plants nothing.')
    return d
  },
  // Noise (Noise.fs) : the glide only shapes the tempo's steps; with sync on, the
  // tempo clocks the evolving; a map is two plain fields (no tint).
  noise: ({ zero, is, isnt, at }) => {
    const d: Why = {}
    if (is('sync', 0)) put(d, ['glide'], 'Sync is free : glide only shapes the steps on the tempo.')
    else put(d, ['evolve'], 'Sync is on : the tempo sets how fast it changes.')
    if (zero('drift')) put(d, ['angle'], 'Drift is at 0 : nothing moves along the angle.')
    if (at('octaves', 1)) put(d, ['rough'], 'One octave : there are no finer copies to weigh.')
    if (isnt('field', 0)) put(d, ['tint'], 'A map is two plain fields, red and green : no tint.')
    return d
  },
  'gen-veins': ({ zero, is }) => {
    const d: Why = {}
    if (is('kind', 2)) put(d, ['blade', 'bladeAmt'], 'Roots have no blade.')
    if (zero('bladeAmt')) put(d, ['blade'], 'Blade amount is at 0.')
    if (zero('relief')) put(d, ['lightAngle'], NO_RELIEF)
    return d
  },
  colony: ({ zero }) => one(zero('relief'), 'lightAngle', NO_RELIEF),
  mycelium: ({ zero }) => one(zero('relief'), 'lightAngle', NO_RELIEF),
  'dye-field': ({ zero }) => one(zero('relief'), 'lightAngle', NO_RELIEF),
  scan: ({ zero }) => {
    const d: Why = {}
    if (zero('drift')) put(d, ['driftAngle'], 'Drift is at 0.')
    if (zero('relief')) put(d, ['lightAngle'], NO_RELIEF)
    return d
  },
  erosion: ({ zero }) => one(zero('relief'), 'lightAngle', NO_RELIEF),
  membrane: ({ zero }) => one(zero('relief'), 'lightAngle', NO_RELIEF),
  ground: ({ zero, isnt }) => {
    const d: Why = {}
    if (isnt('kind', 0)) put(d, ['drying'], 'Only cracked mud dries.')
    if (zero('relief')) put(d, ['lightAngle'], NO_RELIEF)
    return d
  },
  slabs: ({ zero }) => one(zero('accent'), 'tint', 'Accent is at 0 : no accent cells to color.'),
  'particle-drift': ({ zero }) => ({
    ...one(zero('trail'), 'fade', 'Trail is at 0 : no trail to fade.'),
    ...one(zero('irregular'), 'evolve', NO_SHAPE)
  }),
  ash: ({ zero }) => one(zero('irregular'), 'evolve', 'Irregular is at 0 : the flecks are round, there is no shape to evolve.'),
  shapes: ({ is }) => one(is('shape', 0, 1, 4), 'spin', 'This shape does not turn.'),
  'ten-print': ({ zero }) => one(zero('accent'), 'tint', 'Accent is at 0 : no accent cells to color.'),
  differential: ({ zero }) => one(zero('rate'), 'ratio', 'Rate is at 0 : the waves do not spread.'),
  organic: ({ zero, is }) => one(zero('rate') && is('mode', 0, 1), 'flow', 'Rate is at 0 : fire and water stand still.'),
  // ── Nodes ──
  'node-feedback': ({ zero, is }) => {
    const d: Why = {}
    if (is('keyMode', 0)) put(d, ['keyThresh', 'keySoft', 'border', 'borderHue'], 'The keyer is off.')
    if (zero('border')) put(d, ['borderHue'], 'Key border is at 0.')
    if (zero('delayMix')) put(d, ['delay', 'rgbDelay', 'route'], 'Delay echo is at 0.')
    if (zero('couple')) put(d, ['couple2'], 'Couple is at 0 : there is no second buffer.')
    if (zero('hue')) put(d, ['hueCurve'], 'Hue cycle is at 0.')
    if (zero('zoom') && zero('rotate')) {
      put(d, ['pivot'], 'Zoom and rotate are at 0 : nothing turns around the pivot.')
      put(d, ['couple2'], 'Zoom and rotate are at 0 : nothing for the second buffer to diverge.')
    }
    return d
  },
  'node-datamosh': ({ zero, isnt }) => {
    const d: Why = {}
    if (zero('actant')) put(d, ['actantTrig', 'actantRate', 'actantLife'], 'Actants are at 0.')
    if (zero('autoBloom')) put(d, ['cutSense'], 'Auto-bloom is at 0 : no cuts are listened for.')
    if (isnt('mode', 1) && zero('reseed') && zero('bleed')) put(d, ['block'], 'Only the sticky mode, reseed and chroma bleed use blocks.')
    return d
  },
  'node-ibfv': ({ zero, at }) => {
    const d: Why = {}
    if (zero('push')) put(d, ['angle'], 'Wind is at 0.')
    if (at('swirl', 0.5)) put(d, ['swirlX', 'swirlY'], 'Swirl is at its middle (none) : no center to place.')
    return d
  },
  'node-autocutter': ({ zero }) => one(zero('contour'), 'curve', 'Contour is at 0 : there is no curve to lengthen.'),
  'node-mosaique': ({ zero, is }) => {
    const d: Why = {}
    if (is('shape', 0)) put(d, ['irregular'], 'The grid is regular.')
    if (is('shape', 0, 1) || zero('irregular')) put(d, ['drift'], 'Only irregular tiles drift.')
    return d
  },
  'node-transfert': ({ is }) => {
    const d: Why = {}
    if (is('mode', 0)) put(d, ['taps', 'falloff', 'bidirectional'], 'Displace mode leaves no trail.')
    if (is('mode', 1)) put(d, ['channelSpread'], 'Trail mode does not pull the colors apart.')
    return d
  },
  'node-scanner': ({ zero }) => one(zero('jitter'), 'tear', 'Line jitter is at 0 : nothing rips.'),
  'node-fieldstore': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('mode', 1)) put(d, ['hue', 'drift'], 'Only color trail stamps in an ink.')
    if (is('key', 5)) put(d, ['threshold', 'invert'], 'No key : everything is written.')
    if (isnt('clock', 1, 2)) put(d, ['every'], 'Only every N frames and bursts count frames.')
    return d
  },
  'node-chronoscan': ({ isnt }) => {
    const d: Why = {}
    if (isnt('source', 2)) put(d, ['angle', 'sweep', 'sweepMode'], 'Only the slit-scan control sweeps.')
    return d
  },
  'node-parallax': ({ zero }) => {
    const d: Why = {}
    if (zero('amount')) put(d, ['angle'], 'Parallax is at 0.')
    if (zero('sway')) put(d, ['swayRate'], 'Sway is at 0.')
    if (zero('dof')) put(d, ['dofShape'], 'Depth blur is at 0.')
    if (zero('dof') && zero('fog')) put(d, ['focus'], 'Depth blur and fog are at 0 : nothing to focus.')
    return d
  },
  // ── FX ──
  'fx-perspective': ({ zero }) => {
    const d: Why = {}
    if (zero('wave')) put(d, ['waves', 'waveRate'], 'Wave is at 0.')
    if (zero('bend') && zero('wave')) put(d, ['axis'], 'Bend and wave are at 0 : the surface is flat.')
    return d
  },
  'fx-shatter': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('sync', 0)) put(d, ['rate'], 'Sync grabs on the tempo.')
    if (is('pattern', 7)) put(d, ['scale', 'flip', 'slide'], 'The key follows the picture\'s own tones.')
    return d
  },
  'fx-crawl': ({ is }) => {
    const d: Why = {}
    if (is('palette', 1)) {
      put(d, ['stops', 'colorA', 'colorB', 'colorC', 'colorD', 'colorE'], 'Picture takes its colors from the picture.')
      return d
    }
    if (is('stops', 2)) put(d, ['colorC'], 'Only the first stops are used.')
    if (is('stops', 2, 3)) put(d, ['colorD'], 'Only the first stops are used.')
    if (is('stops', 2, 3, 4)) put(d, ['colorE'], 'Only the first stops are used.')
    return d
  },
  'fx-colorize': ({ isnt, zero }) => {
    const d: Why = {}
    if (zero('depth')) {
      put(d, ['mapping', 'levels', 'soft', 'rotate', 'cycle', 'turns', 'settle', 'rampSpace'], 'Depth is at 0 : the picture is untouched.')
      return d
    }
    if (isnt('mapping', 7)) put(d, ['turns'], 'Repeats is for the REPEAT type.')
    if (zero('soft')) put(d, ['rampSpace'], 'Soft is at 0 : the steps are hard, no two colors are blended.')
    return d
  },
  'fx-store-zoom': ({ at, zero }) =>
    one(at('zoom', 1) && zero('stretch'), 'magnify', 'Zoom is 1 and stretch is 0 : nothing is enlarged.'),
  'fx-transform': ({ zero, is, isnt }) => {
    const d: Why = {}
    if (isnt('shape', 0)) put(d, ['wrap'], 'A shape cuts the picture : nothing wraps.')
    if (is('shape', 0) && ['cropUp', 'cropDown', 'cropLeft', 'cropRight'].every(zero))
      put(d, ['cutout'], 'Nothing is cropped or shaped : nothing to cut out.')
    if (is('shape', 1, 15)) put(d, ['rotate'], 'A circle or a ring looks the same turned.')
    if (zero('slide')) put(d, ['glide'], 'With no slide, moves arrive at once.')
    return d
  },
  'fx-glass': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('pattern', 7)) put(d, ['columns', 'rows', 'squircle', 'gap', 'magnify', 'lensVary'], 'Only the LENS GRID pattern has lenses.')
    if (is('pattern', 7)) put(d, ['scale'], 'The lens grid is counted by its columns and rows.')
    return d
  },
  'fx-compress': ({ is, isnt }) => {
    const d: Why = {}
    if (isnt('view', 1)) put(d, ['gain', 'under', 'look'], 'Show is THE PICTURE : what is lost is not drawn.')
    return d
  },
  'fx-palette': ({ is, zero }) => {
    const d: Why = {}
    if (zero('blend')) put(d, ['rampSpace'], 'Blend is at bands : no two colors are blended.')
    if (is('stops', 2)) put(d, ['colorC'], 'Only the first stops are used.')
    if (is('stops', 2, 3)) put(d, ['colorD'], 'Only the first stops are used.')
    if (is('stops', 2, 3, 4)) put(d, ['colorE'], 'Only the first stops are used.')
    return d
  },
  'fx-tracking': ({ zero }) => one(zero('bleed'), 'bleedRange', 'Chroma bleed is at 0.')
}

/** Inputs to grey out (they do nothing right now), name → why. `modulated` :
 *  the inputs a modulator or a Meta knob drives. */
export function groupDim(
  shaderId: string,
  values: Record<string, Value>,
  modulated: ReadonlySet<string> = new Set(),
  slot: { side?: boolean } = {}
): Record<string, string> | undefined {
  const f = DIMS[shaderId]
  if (!f) return undefined
  const ins = inputsForShader(shaderId)
  const v = (k: string): number => {
    const x = values[k]
    if (typeof x === 'number') return x
    const d = ins.find((i) => i.name === k)?.def
    return typeof d === 'number' ? d : 0
  }
  const free = (k: string): boolean => !modulated.has(k)
  const out = f({
    v,
    zero: (k) => free(k) && Math.abs(v(k)) < 0.001,
    is: (k, ...vals) => free(k) && vals.includes(Math.round(v(k))),
    isnt: (k, ...vals) => free(k) && !vals.includes(Math.round(v(k))),
    at: (k, x) => free(k) && Math.abs(v(k) - x) < 0.001,
    side: !!slot.side
  })
  return Object.keys(out).length ? out : undefined
}

export function GroupedControls({
  groups,
  inputs,
  values,
  onChange,
  modTargetFor,
  dim
}: {
  groups: ControlGroup[]
  inputs: IsfInputDesc[]
  values: Record<string, Value>
  onChange: (name: string, value: Value) => void
  modTargetFor?: (inputName: string) => ModTarget
  dim?: Record<string, string>
}): JSX.Element {
  // XY pads never go in a column (a pad one line tall per row would be a wall of
  // blank space) : they stand together at the right.
  const pads = inputs.filter((i) => i.type === 'point2D')
  const byName = new Map(inputs.filter((i) => i.type !== 'point2D').map((i) => [i.name, i]))
  const named = new Set(groups.flatMap((g) => g.inputs))
  const rest = inputs.filter((i) => !named.has(i.name) && i.type !== 'point2D')
  const cols = [
    ...groups.map((gr, i) => ({
      ...gr,
      color: gr.color ?? ORDER[i % ORDER.length],
      list: gr.inputs.map((n) => byName.get(n)).filter((i): i is IsfInputDesc => !!i)
    })),
    ...(rest.length ? [{ title: 'more', color: COL.muted, inputs: [], list: rest }] : [])
  ].filter((g) => g.list.length > 0)
  // Columns at least wide enough for a usable slider beside the label and the
  // number, sharing the band's width, wrapping two by two when it narrows.
  return (
    <div className="flex flex-wrap items-start gap-x-5 gap-y-2 px-2 py-1.5">
      {cols.map((g) => (
        <div key={g.title} className="min-w-[15rem] max-w-[24rem] flex-1">
          <div className="flex items-center gap-2 pb-0.5">
            <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.12em]" style={{ color: g.color }}>
              {g.title}
            </span>
            <div className="h-px min-w-0 flex-1 opacity-30" style={{ background: g.color }} />
          </div>
          <AutoControls
            inputs={g.list}
            values={values}
            onChange={onChange}
            modTargetFor={modTargetFor}
            dim={dim}
            layout="vertical"
            bare
          />
        </div>
      ))}
      {pads.length > 0 && (
        <div className="shrink-0">
          <AutoControls inputs={pads} values={values} onChange={onChange} modTargetFor={modTargetFor} dim={dim} layout="wrap" />
        </div>
      )}
    </div>
  )
}
