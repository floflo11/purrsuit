# Purrsuit
Sixteen cats are hiding in a Christmas room. Find them with a ball of yarn and meet each one up close.

## Play
Open the single-file edition in a current browser with WebGL 2 and hardware acceleration enabled. For the editable version, serve the dist directory over HTTP. With Python 3 installed, run the following command from this project directory.

    python3 -m http.server 8080 --bind 127.0.0.1 --directory dist

Open http://127.0.0.1:8080 in your browser. The game has no back end or external runtime dependencies. Run the core tests with Node 22 or later using `node --test tests/*.test.mjs`.

## Controls
- Tap or click a hiding spot to toss the yarn. Drag to look and use the wheel or pinch to zoom.
- Aim with the arrow keys and throw with Space. Use + or − for zoom, 0 for the initial view, H for hints, A for the album, M for sound, F for fullscreen and ? for help.
- Tap the cat for another purr. Save a photo or, on browsers with WebCodecs H.264 support, a silent four-second MP4. Open the album to revisit a cat or save a group postcard. The X button opens a draft with your score. Attach your downloaded keepsake if you like.
- Your album stays in the current browser profile when local storage is available. Restarting clears this hunt and changes the coat in each hiding spot.

## How it works
Three.js renders a first-person, depth-mapped room. An estimated depth field and a calibrated rug plane give the room perspective. The camera pans and zooms within this view. Every resting cat has a hand-traced occlusion mask. A throw follows a 3D parabola, and a successful hit releases an articulated cat with an animated spine, legs, paws and a tail that coils around the player’s sock. Each face uses a photographic cutout mapped to a curved mesh. The room is designed for seated play.

The original room, sweater, rug, mascot and cat portraits were created using the built-in image generator. The prompts are included with the source. Sound generated the original instrumental, fireplace, meows and purr. The throw and paper effects use Web Audio. The depth field was estimated with Depth Anything V2 Small. Three.js, mp4-muxer, Nunito and Fraunces carry their original licenses in dist.
