// Plain-English hover-help for whole EFFECTS, keyed by shaderId.
//
// Shown on the effect's name in the Inspector. Each shader already carries a
// DESCRIPTION in its ISF header, but those are written for whoever is editing
// the shader : they name techniques (Sobel, macroblocks, optical flow) and list
// parameters. These say what the effect DOES TO THE PICTURE and when you would
// reach for it, in words that assume nothing.
//
// House rules for anything added here: at most four sentences, no parameter
// lists (the per-input hints in inputHints.ts do that job), and no technique
// name unless the sentence also explains it.

export const SHADER_BLURBS: Record<string, string> = {
  // ── Color ────────────────────────────────────────────────────────────
  'fx-posterize':
    'Collapses smooth gradients into a few flat bands of tone. Skies and soft shadows become poster-like steps instead of continuous shading. One of the core building blocks for turning video into graphic, printed-looking imagery.',
  'fx-palette':
    'Throws away the original colors and re-paints the image using a gradient you choose, from two to five stops. Dark areas take the first color, bright areas the last, everything else blends between. This is the main tool for making any source match a chosen palette. It can also slide the picture slowly along the ramp and back, the old color-cycling trick.',
  'fx-grade':
    'The everyday brightness, contrast, gamma, saturation and lift control. Use it to sit a layer properly in the mix before anything else touches it. Pulling saturation down is often what makes a busy composite read clearly.',
  'fx-hue-rotate':
    'Rotates every color around the color wheel, so reds become greens, greens become blues, and so on. It can push the shift harder in the bright parts or the dark parts instead of evenly. Good for recoloring a source without flattening it the way a palette map does. Given a cycle rate, it keeps turning the whole picture around the wheel on its own.',
  'fx-colorize':
    'Reads the picture through a table of sixteen colors you set, the way an early digital video instrument did : stepped bands, channel sums that wrap into oil-on-water colors, contour lines at each level. Eight ways to pick a level (tone, hue, tint, glass, channels, wrap, contour, repeat), and one depth that runs from nothing through zero into the negative. Turn the table by hand or let it cycle.',
  'fx-colorizer':
    'Takes the image down to brightness alone and paints it back with three colors: one for the darks, one for the mid-tones and one for the lights. Push the gain or bias and the fold wraps the overflow back into range, carving extra color bands out of a smooth gradient; invert runs the map backward into a color negative. Modeled on analog video colorizers.',
  'fx-threshold':
    'Cuts the picture into just two tones at a brightness you pick, with a softness control for how hard the edge is. Everything above the line goes white, everything below goes black. Put a Palette after it to turn those two tones into any two colors, or switch on the alpha key to keep the colors and cut the dark side away to transparency.',
  'fx-glass':
    'The picture behind patterned glass that really bends the light : fluted columns, fine reeds, rippled cathedral glass, hammered dimples, a pebble, prisms, plain frost or a grid of squircle lenses that each enlarge what is under them, with the color split at every edge and the window\'s light on the ridges.',
  'fx-rain-pane':
    'The picture behind a window in the rain : a misted pane, drops beading on it like little lenses, some sliding down in fits and starts and clearing a trail through the fog.',
  'fx-thinfilm':
    'The picture as the thickness of a soap film or an oil slick : every thickness gives back its own color, in the orders every bubble shows, slowly running in currents of its own.',
  'node-drape':
    'The picture printed on a sheet of cloth you grab on the preview : it hangs like a curtain, flies like a flag or floats, the wind and the sound move it, people in the Room press into it.',
  'node-touch':
    'Makes any picture touchable : lay a hand on the preview (or pinch, or let the Room\'s people walk in) and the picture is pushed, swirled, dragged, magnified or pulled in, then springs back. Its rings mode is a shockwave that a kick or a pad can fire.',
  'node-slick':
    'Crude oil spreading over the picture : spills where you click, on the beat or the sound, a tide from an edge or a coverage you ride, black and wet in the middle, a petrol rainbow at its thin edges; it drips, recedes and stains.',
  'node-ripple':
    'The picture seen through water : rain, the sound\'s hits, a stone, the picture\'s own motion or a hand trailing through it make rings that travel, cross and come back from the edges (the rim, on the dome).',
  'node-inflate':
    'Blows the layer up into volume : its shape gets a real height, rounded in from its edges, lit as clay, plastic, metal, chrome, soap film or glass, live. Text or a silhouette comes out as liquid chrome.',
  'fx-solarize':
    'Inverts only the parts of the image brighter than a chosen level, leaving the rest alone. Highlights turn inside-out while shadows stay normal, which is the strange tonal flip you see in darkroom prints. Subtle settings read as a glow; extreme ones read as a negative.',
  'fx-vibe':
    'The always-on color finish for the whole output, and the single biggest influence on how a session looks. It grades the picture and maps it through a palette of your own stops or a generated color chord, and its auto-levels can stretch it to its full tonal range. A full global Randomize keeps it as it is and a partial one only nudges it, so your chosen look survives; the Finishing dice re-rolls it.',

  // ── Stylize ──────────────────────────────────────────────────────────
  'fx-dither':
    'Reduces the image to very few tones, then uses a fine grid of dots to fake the shades in between. It is how old newspapers and early computers showed gradients. Gives a crisp, printed texture rather than a smooth blur.',
  'fx-halftone':
    'The picture as a printed screen of dots : one ink on paper, two inks, or CMYK with every plate at its own angle and slightly out of register, or its own colors as dots of light on black.',
  'fx-riso':
    'The picture printed on a risograph : separated into two or three spot inks, each plate grainy and slightly out of register, starved of ink in patches, overprinted on paper.',
  'fx-pixelate':
    'Reduces the picture to square blocks of one color each, so detail disappears into a coarse mosaic. Each block takes its center pixel by default, which sparkles as detail moves; the average control calms it. The blocks stay properly square regardless of the frame shape. Pairs naturally with Posterize and Dither for a fully digital-looking treatment.',
  'fx-edge':
    'Finds the outlines in the image and draws them as lines, which you can blend over the original or use alone. Flat areas go dark and anything with contrast lights up as contour; in ink mode the outlines are drawn dark over the picture instead. Turns a photographic source into line-work.',
  'fx-sharpen':
    'Lifts fine detail so edges bite. Most useful after something soft, where it makes dithers crisp again and snaps posterized bands back into shape. A little goes a long way.',
  'fx-grain':
    'Adds noise modeled on real media rather than generic static. Film grain clumps and sits mostly in the mid-tones; digital sensor noise behaves quite differently; the parasite modes add the interference of old broadcast gear. Choose the medium and the picture inherits its texture.',
  'fx-scanlines':
    'Darkens alternating horizontal lines across the picture, as if it were being displayed on a tube monitor. An optional slow roll drifts them down the frame. It only ever darkens, so it adds texture without washing the image out.',
  'fx-crt-screen':
    'Wraps the whole picture in an old television: the glass bulges, color separates toward the corners, a fine grille sits over everything and the edges fall into shadow. It is the complete tube look in one effect rather than a single element of it. Good as a final treatment on an otherwise clean composite.',
  'fx-pixelmask':
    'Shows the picture only where a repeating pattern allows it, hiding the rest. The pattern can be a monitor grille, a shadow mask, dots, a grid or noise. The image ends up looking like it is being viewed through a physical screen.',
  'fx-fold':
    'Mirrors the image once across a line you can move, with the reflected half slidable. One deliberate fold makes a composition; this is why it will not do radial or kaleidoscope symmetry. Use it to build a diptych or to answer a shape with itself.',
  'fx-transform':
    'Zooms, moves and rotates the picture inside its layer, either wrapping at the edges or leaving the uncovered area empty so the layers below show through. It is the plain compositional tool: place and scale a source without touching the layer itself. The four crop sliders black out the top, bottom, left and right edges (or cut them to transparent), and a shape can clip the layer to a circle, star or other silhouette. Wrapping turns a slow pan into an endless tile.',
  'fx-ntsc':
    'Recreates the color smearing and rainbow shimmer of old composite video, where the picture and its color share one crowded signal. Sharp edges crawl with dot-rainbows, colors bleed sideways, and the two interlaced scan fields can be pulled slightly apart so the image shivers. A cheap approximation of the look, not a real broadcast encoder.',
  'fx-abstraction':
    'One dial that carries the image away from being a picture of something toward being pure texture. As you raise it the picture is dragged along its own lines of brightness until subjects dissolve into movement. Very useful when you want a recognizable source to stop being recognizable.',
  'fx-motif':
    'Repeats the image somewhere else in the frame, moved, turned, resized and optionally mirrored, each copy fainter than the last. The result is the same gesture answering itself across the picture, like a phrase repeated at a different pitch. Directional rather than radial, so it never becomes a mandala.',
  'fx-force-lines':
    'Bands the picture by brightness and slides neighboring bands against each other: straight up and down, or along and across the image’s own contours. Edges tear into engraved, gritty seams while flat areas stay whole. Strong settings turn a photograph into flowing strata.',
  'fx-aperture':
    'Puts a projector gate in front of the image: an iris, a slit, or a film-gate rectangle. It can flicker and breathe like a real gate rather than sitting perfectly still. Reach for it when you want the image to feel projected rather than displayed.',

  // ── Distortion ───────────────────────────────────────────────────────
  'fx-displace':
    'Pushes the picture around with a slowly drifting noise field, so it ripples and wanders. The distortion is deliberately lopsided rather than symmetrical, which keeps it feeling organic. A small amount adds life; a lot dissolves the subject.',
  'fx-distort':
    'Ten different warps under one set of controls: waves, ripples, bulges, pinches, twists, glass and more. Because they share an amount, scale, center and angle, you can audition very different distortions without relearning anything. The workhorse when you know you want the image bent but not how.',
  'fx-perspective':
    'Lays the layer on a plane in space and looks at it through a lens : lean it back into a floor, swing it into a wall that runs off to the side, curl it like a page or ripple it into a ribbon. Tiled, the plane runs all the way to the horizon, and fog lets the far side melt into the layers below. Flat sources become architecture.',
  'fx-wavefold':
    'Drives the brightness up and reflects it back down each time it would clip, over and over. Smooth gradients get carved into hard contour bands, like a topographic map of the light. Borrowed from analog synthesis, where the same trick turns a plain tone harsh and metallic.',
  'fx-rutt':
    'Redraws the picture as a stack of horizontal scan lines, each pushed by how bright the image is there, so a flat frame becomes a relief landscape. By default bright regions hang down below their lines; flip the relief and they rise into ridges, the classic video-synthesizer scan-processor look.',
  'fx-smear':
    'Streaks the bright parts of the image along a direction, fading as they go. Only the highlights run, so the picture keeps its structure while the lights bleed. Reads as light dragging rather than as camera blur.',
  'fx-streak':
    'Blurs everything along one direction rather than outward in all directions. Unlike Smear it treats bright and dark alike, so it reads as the whole camera dragging. Use it for speed, wind, or to soften a layer without losing its shape.',

  // ── Time ─────────────────────────────────────────────────────────────
  'fx-wide-time':
    'Averages the last several frames together, so the picture continuously blends with its own recent past. Movement smears into slow, evolving shapes rather than staying sharp. Because the blend modes brighten or darken by nature, a preserve control can anchor the exposure back to the live image.',
  'fx-light-trails':
    'Keeps the brightest value each pixel has recently had, fading it slowly. Anything bright leaves a trail behind it while dark areas stay clean. It is a long-exposure photograph that never stops being taken.',
  'fx-slit-buffer':
    'A writing head sweeps across the frame, freezing the live image into place as it passes. Every column you see was captured at a different moment, so a still subject looks normal and a moving one is stretched through time. One of the clearest ways to make time itself visible.',
  'fx-difference-bloom':
    'Shows only what changed between one frame and the next, echoed in a ring of halos around each moving edge, with a short afterglow once the motion stops. Anything that holds still disappears into black; anything that moves glows. Point it at a near-static source and only the gesture survives.',
  'fx-stutter':
    'Freezes the picture in bursts instead of letting it run smoothly. Horizontal bands can hold independently of one another, so parts of the frame stall while the rest keeps moving. The result is a broken, unpredictable rhythm rather than an even stutter.',
  'fx-row-echo':
    'Picks bands of rows at random and freezes each one onto its top line, repeating it downward. Whole strips of the picture smear into flat streaks until they refresh. Reads as a display failing to redraw itself.',
  'fx-triangle-flicker':
    'Pulses the brightness up and down on a steady rhythm, with an optional hard on/off strobe. It can also shuffle the color channels on each pulse. It runs free at its own rate rather than locking to the tempo. Best used sparingly : the output limiter tempers it, but it is a strong device.',
  'fx-feedback-zoom':
    'Feeds the image back into itself through a zoom and a twist, so echoes march inward or outward forever. Each generation is slightly smaller and turned, building tunnels and spirals out of any source, around a center that slowly wanders instead of sitting dead in the middle. This is the deepest version of the afterglow the instrument is named after.',

  // ── Glitch ───────────────────────────────────────────────────────────
  'fx-chroma-shift':
    'Pulls the red, green and blue versions of the picture apart along an angle. Edges pick up colored fringes, the way a cheap lens or a mistuned signal would. Kept subtle by default, it is the house signature rather than a spectacle.',
  'fx-rgb-shift':
    'Separates the color channels geometrically: red and blue are pushed apart in opposite directions and scaled in opposite ways about the center, while green holds still. Stronger and more controllable than Chroma Shift, it can pull a picture into three drifting ghosts. Useful when you want the split to be the subject, not an accent.',
  'fx-slice-shuffle':
    'Cuts the frame into horizontal bands and jumps some of them sideways, re-rolling on a clock. Only a minority move at a time, so the picture stays readable while constantly dislocating. The classic sliced-glitch look.',
  'fx-mosh-blocks':
    'Corrupts the image in square blocks, some grabbing the wrong part of the picture and some with their colors swapped. It re-rolls on a clock so the damage keeps moving. This is the look of a compressed video breaking up.',
  'fx-byte-corrupt':
    'Crushes each color to very few values, then scrambles the arithmetic between channels block by block. Colors turn hard, wrong and non-photographic. It is what damaged data looks like when it still almost decodes.',
  'fx-compress':
    'Reproduces the artifacts of a heavily compressed still: the picture is cut into blocks, each crushed until fine detail vanishes and edges ring. This is the keyframe look rather than the motion smear. Turn it up and the image becomes a memory of itself. Show what is lost and you see what the compression threw away instead, glowing on the edges and textures.',
  'fx-databend':
    'Tears horizontal bands sideways as if the file itself had been edited in the wrong program. It is about damaging the stream rather than the movement, so it sits differently from Datamosh. Sharp, abrupt and rhythmic.',
  'fx-time-glitch':
    'Time smeared, then broken inside its own memory : the picture leaves trails, and on a stepped clock soft regions of that memory, warped like ink, flow along swirling currents, tear in bent wisps, stick or crush, swelling and healing from step to step. Because the memory feeds back, every glitch is smeared and remembered, then glitched again; a second round of damage hits the result on its way out. A burst throws it into a fit of chaos that dies away.',
  'fx-break':
    'The picture cracks like a pane hit by a stone : cracks race out from the impact and round it, the pieces tilt and catch the room\'s light on their faces and chamfered edges, then hold, drift apart, fall or heal back together. Hit it from a beat, a click on the preview or a hand, or let it break by itself every few seconds.',
  'fx-key':
    'Cuts part of the picture to transparency so the layers below show through : a color (a green cloth, a costume), the grays (keeping only what is colored), everything but the outlines, or one channel. A clean edge with choke, feather and despill; show matte to set it up.',
  'fx-droste':
    'The picture inside itself forever, wound into a spiral : each turn goes one level deeper into a smaller copy of the whole frame, and the zoom flies in without end. Wind it in more strands or none (plain nested frames), turn it, and put its center where you click.',
  'fx-painted-frames':
    "Dye painted straight onto the film, a new painting on every drawing : pools of color with dark dried rims, smears and dust. It shimmers rather than flows. Clear or black leader, warm, cool, every hue or the picture's own colors, a mirrored second roll, the closed-eye field, pressed leaves, rests on leader, and your own brush on the preview.",
  'fx-pixelsort':
    'Finds runs of pixels within a brightness range and pulls each run toward its brightest value along an axis, so parts of the image pour into smooth streaks. Bright or dark regions can be targeted independently. The signature glitch effect, and still one of the most legible.',
  'fx-ringing':
    'Repeats faint, alternating-sign echoes just off every hard edge. It is the halo an over-sharpened or over-compressed broadcast picks up. Fine amounts add a subtle electronic crispness; heavy amounts turn edges into ripples.',
  'fx-sync-loss':
    'The picture rolls down the screen, catches, and tears in horizontal bands. It is a monitor losing its hold on the signal. Use it as an event rather than a constant, or bind it to a trigger.',
  'fx-tracking':
    'The tape-tracking error of a worn VHS: a noisy band that drifts through the frame, lines shifted at random, color bleeding at the edges. Rebuilt from a well-known model of the real fault rather than approximated. Instantly reads as domestic video.',
  'fx-decay':
    'Wears the picture down the way a tape dub or a worn print wears down: color bleeds, blocks crush, lines jitter and drop out, and the head switch can tear the bottom of the frame. It stacks generations of loss rather than simulating one specific fault. Excellent for taking the digital newness off a source.',

  // ── Texture ──────────────────────────────────────────────────────────
  'fx-granular':
    'Shatters the frame into a grid of small overlapping grains, then scatters and rotates each one and lets it bleed into the next frame, so the echoes spiral. The image survives as a cloud of its own fragments. Borrowed from granular sound synthesis, where the same idea turns a note into a texture.',
  'fx-mosaic':
    'Reads the picture as a grid of cells and replaces each with a single color of its own (its center pixel, or its average), redrawn as a shape that swells with brightness. It is analysis and resynthesis rather than simple blurring, so the result feels constructed. Coarse settings turn any source into a tiled panel.',
  'fx-optical-rain':
    'Shatters the edges of the image into vertical streaks that drift downward, each fragment carrying a little of the color it came from. The picture appears to be dissolving into falling threads. One of the stereoscopic-texture effects, and it pairs well with the 3D stage in the Finalizer.',
  'fx-shatter':
    'Turns movement into texture. A still frame is grabbed again and again, and a fine pattern switches between it and the live picture : where nothing moves the two match and the picture looks untouched, wherever something moves the pattern shows. A motion detector that draws in checks, bars or dots, on a clock or on the beat.',
  'fx-crawl':
    'Colors the picture by how long ago each place last changed. Anything that moves leaves bands of color behind it, each band the places it passed at the same moment, and the palette turns slowly through them so the contours crawl. A map of time drawn by the motion itself, in a palette you choose or in the picture\'s own colors.',
  'fx-store-zoom':
    'Reads the picture the way a low-resolution frame store would : one zoom that enlarges and cuts into uneven blocks at once, wide or tall pixels, a pan that wraps around the frame, and a mirror that appears where the address runs off the end. Deliberately crude : the stepped blocks are the point.',
  'fx-phosphene':
    'The lingering ghost you see after looking at something bright, which is what the whole instrument is named after. A bright shape burns in and then hangs there in its opposite color once it has moved on. Slow settings leave a long, painterly memory of the image.',

  // ── Native nodes ─────────────────────────────────────────────────────
  'node-transfert':
    'Takes the MOVEMENT of another layer and imprints it onto this one. The chosen layer never appears; only its motion does, either pushing this picture around or smearing it along the direction that layer is traveling. Pick which layer to read in the Inspector.',
  'node-convolve':
    'Treats another layer as a stamp, and prints a copy of its shape at every bright point of this one. Whatever texture or glare the other layer has is transferred onto this image. Because the stamp can be a live layer, the signature it imprints keeps changing.',
  'node-mosaique':
    'Rebuilds this image as a mosaic of another. The frame is cut into patches, and each is swapped for the tile of the other layer that best matches its color and structure. Tiles turn and re-tint to fit, seams melt, and matches hold across frames so it does not flicker. Pick which layer supplies the tiles in the Inspector.',
  'node-reponse':
    'Sums this layer’s last several frames through a shaped envelope, so trails swell and fade with a rhythm instead of decaying evenly. It is the visual equivalent of a reverb tail. Uses only its own history, so it needs no other layer.',
  'node-feedback':
    'Points the layer at its own previous frame through a slowly drifting zoom and rotation, which is how tunnels, trails and living textures appear out of nothing. An automatic gain control holds the loop at the brightness of the live layer, so it neither dies out nor runs away to white, and a dark picture stays dark. Deliberately off-center, so it stays organic instead of becoming a symmetrical mandala.',
  'node-codecmosh':
    'A real datamosh: the picture goes through an actual video encoder and decoder, and the keyframes between them are withheld on purpose. When the picture cuts, the new motion drags the old image around until a clean frame returns, the way a broken video file smears. Repeat or drop motion frames for more damage, or borrow the movement of another layer.',
  'node-datamosh':
    'Makes the picture slide along its own movement, the way a broken video file smears when its keyframes are missing. Turn the refresh down and a new scene drags the previous one around, so figures melt into and out of the image. It rebuilds that compression behavior in real time from the motion itself, with no codec involved.',
  'node-scanner':
    'Works like a flatbed scanner: a head sweeps the frame and captures only the line it is crossing, holding it until the head comes round again. Anything that moves while the head travels is stretched or repeated along the sweep. Fire the trigger to start a pass, or let it run in a loop.',
  'node-autocutter':
    'Chops the frame into pieces and shuffles them among each other, like a cut-up collage, while live video keeps playing inside every piece. The Shape control switches between rectangular cuts and an irregular Voronoi mosaic, and the cuts can bend into torn curves with ragged paper edges. Set an auto re-cut rate and a Crossfade to dissolve one layout into the next instead of snapping. Turn the mask up and pieces fall away until a single one is left.',
  'node-chronoscan':
    'Lets every part of the picture live at a different moment. It keeps a short history and then decides, pixel by pixel, how far back to look, driven by a sweep, by the image’s own brightness, or by another layer. One frame ends up containing many different presents.',
  'node-sediment':
    'A long memory: the brightest traces of everything that has passed sink slowly back toward black over seconds or minutes. It also stores occasional snapshots that can be brought back to the surface. Built for durational work, where the picture should carry where it has been.',
  'node-depthscan':
    'A plane sweeps through the depth of the picture and lights what it crosses, with a crisp contour where it meets the picture and a wake behind it; or only a band of depth is kept and the rest falls away, a depth matte. On the beat, by hand or on its own. With the depth engine on AI it reads the depth of the picture it is given; with depth off, its brightness.',
  'node-parallax':
    'Gives a flat image real depth: near things shift more than far things as the camera gently sways, with focus falling off and distance sinking into haze. It needs the depth engine switched on (the Performance tab, at the head of its picture section) to know what is near and what is far. With depth off it passes the picture through untouched.',
  'node-eternalism':
    'Holds two frames a moment apart and alternates them across a black shutter, so a slice of time hangs there moving without ever going anywhere. It is persistence of vision turned into a signal path. Slower rates shimmer; faster ones fuse into a single strange image.',
  'node-afterimage':
    'Where a bright shape has been and then left, its ghost appears in the opposite color and slowly fades. This is what your eye does on its own after staring at something, described by Goethe two centuries ago. The ghost can be a plain dark subtraction or a full complementary color.',
  'node-melt':
    'Softens the picture along its own light-and-dark edges and keeps feeding its last frame back in, so the boundaries between forms bleed. Turn the creep up and the melted front walks outward a few pixels a second, the bright side spilling over the dark (or the dark eating in), the image melting at its contours. Unlike a datamosh it is driven by edges, not motion, so it keeps going even on a still picture.',
  'node-faultline':
    'A dirty vision-mixer that throws momentary faults into the picture and stays completely clean between them. A rate and a dirt dial decide how often it fires (or hit the trigger by hand), and each fire drops the signal out, hard-cuts to a frozen frame, knocks the timebase sideways, or sweeps a band of switching noise across the cut. Best on the master chain, where the whole program glitches like circuit-bent kit.',
  'node-reaction':
    'Reaction-diffusion grown by the picture : its darks and lights grow different patterns, it plants new growth along its edges or where it moves, and the pattern travels with its motion. The pattern comes back through the picture, inked over it, carved into it, as a matte or as a lens.',
  'node-fluid':
    'A real fluid that carries the picture : where the picture moves it stirs the water, its light can rise like smoke, and the water has a restlessness of its own, so any film or generator gets smeared, curled and marbled. Still parts can stay sharp.',
  'node-ibfv':
    'Drags a cloud of dye along a flowing field and keeps topping it up with fresh noise, so the noise smears into long flow-aligned filaments : a wake of material trailing the motion. The field is a slow curl-noise swirl that is always moving (so even a still picture streams) plus the image’s own movement, and the dye can be tinted by the picture so it reads as its own substance flowing. Decays into structure rather than glowing, so it stays matte.',
  'node-remap':
    'The classic remap move : another layer tells each pixel where to read from, its red as the horizontal position and its green as the vertical. A gradient layer bends the picture smoothly, a noisy one shatters it. Switch to offset to nudge pixels instead of relocating them.',
  'node-lumablur':
    'A blur whose strength changes across the picture, following the brightness of another layer or of the image itself. Set how blurred the dark parts and the bright parts get. In depth focus it reads the depth map instead, so one plane stays sharp and the rest melts like a camera lens.',
  'node-gooey':
    'The blur-then-threshold trick : the picture is blurred and cut at a brightness level, so shapes near each other flow together into soft blobs, like metaballs or a lava lamp. Blur sets how far they reach, level where the edge sits. Set melt to where it is warm and only the places your hand, the people in the room or the sound have warmed melt, then cool back, a colored rim on the melting edge.',
  'node-silhouette':
    'Finds the people in whatever it is dropped on, a film, a camera or a stream, and cuts them out of their surroundings : the picture where they are and nothing elsewhere, a white matte to key another layer, a flat colored figure, or the picture with them taken away. Pick a fill and another layer is drawn where they are instead : people made of a painted field or of another film, their own light kept on it (mute that layer to see it only in them). A trail leaves fading echoes as they move. The body model runs beside the picture, so the mask follows a few frames behind a fast move.',
  'node-matte':
    'Composites with three pictures, like a classic three-input matte : this layer shows where the matte is bright, a second layer where it is dark. Pick the second layer and the matte in the Inspector. With no matte, this layer keys itself by its own brightness.',
  'node-lookup':
    'Recolors this layer using another layer as a live color table : a line across that layer becomes the palette, and the brightness of each pixel picks its color from it. As the palette layer moves, the colors shift with it.',
  'node-toile':
    'Reworks the picture as a painting that follows its own structure. It finds the direction of each contour and smooths the image into strokes running along it, so forms flatten into coherent paint rather than a uniform blur. Crisp strokes give blocky dabs, smooth ones soft blended paint. Turn up the line to ink the contours with clean, flow-following outlines. The real painterly / scratch pass, as a rack effect.',
  'node-pulfrich':
    'Creates real depth out of sideways movement by delaying one eye slightly behind the other. It is the illusion that appears when you watch a moving picture with one eye darkened. Watch the red/cyan pair through anaglyph glasses, or use the glasses-free slide; either way it needs a source that moves sideways.',
  'node-corrode':
    'Eats the picture away slowly and never repairs it. Blotches seed, then creep outward, so over minutes (from one to about sixty, your choice) the image is consumed, stained dark or dissolved into transparency. It only resets when you deliberately exhume it, which makes it a device for long pieces rather than a moment.',
  'node-decimate':
    'Grabs a fresh frame only now and then and holds it in between, so the picture steps through time instead of flowing. It is the time-lapse or stop-motion feel that a smooth sixty frames a second erases. It can snap hard between grabs or tween continuously across them.',
  'node-fieldstore':
    'Keeps a coarse copy of the picture that never fades, and writes into it only where a key lets it through : the bright parts, the edges, what moves, or another layer. Whatever is written stays as a hard stamp until you clear it, so a moving figure leaves crisp copies of itself instead of a soft trail. Its modes run from trails and ghosts to a live mosaic, a picture assembled from motion alone, or a figure that vanishes into what was there before. The store can slide and wrap around the edges, and carry over into the next scene.',

  // ── The pinned finalizers ────────────────────────────────────────────
  'fx-context':
    'The always-on depth stage, and what makes an image feel like it occupies space. It adds trails that bleed color through time, a soft key light, atmospheric haze, a ghosting or smooth blur and a darkening toward the edges. Every control at zero is a clean passthrough, so it only does what you ask of it.',
  'fx-finalizer':
    'The last stage before the picture leaves the app, and the one that decides its final contrast and texture. It holds the master levels and gamma, an opacity fader, sharpening, and film grain over the graded picture. It also carries the output shaping, the anaglyph 3D stage and the cameraless film treatments.'
}

/** Hover text for one shader, if we have written one. */
export function blurbFor(shaderId: string | null | undefined): string | undefined {
  return shaderId ? SHADER_BLURBS[shaderId] : undefined
}
