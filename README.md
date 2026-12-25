# Starfall Studio

[Play Starfall Studio](https://tszchun0128.github.io/starfall-studio/) · [Open in 9:16 portrait](https://tszchun0128.github.io/starfall-studio/?frame=9:16)

Grow a Christmas tree with a flick of your hand, then dress it in lights, ornaments and snow. Choose from five art styles and record a video in portrait or landscape.

![Snowballs for the Classic, Clay, Pixel, ASCII and Watercolor trees](Snowball%20styles.png)

## Quick start

Open the [live studio](https://tszchun0128.github.io/starfall-studio/) and tap the star to grow your first tree. Choose **Enable camera** to play with hand gestures. You can also use a mouse or touchscreen.

To play offline, select **Code → Download ZIP** on GitHub, extract the archive and open **Starfall Studio.html** in Chrome. This single file contains the artwork, fonts, code, WASM runtimes and tracking models. A computer with WebGL 2 gives the fullest 3D effect.

## Playing

1. Choose a tree. The five previews show Classic, Clay, Pixel, ASCII and Watercolor. The clearing stays empty until you toss the star. The small chevron beside the styles hides them. Choose **Tree styles** to bring them back.
2. Enable the camera and keep your hand in the mirrored picture. Point with your index finger and curl your other fingers. A cursor maps your movement to the entire studio. Rest it over a tool or tree until the ring fills. You can also select the layout and style visibility controls this way.
3. Pinch thumb and index together at the star, or cup your hands around it. Move right and open your fingers. The star drops into the clearing, then rises as the crown opens and lower branches unfold underneath. With the camera above the tree, use a short downward flick. You can release while your hands are still in the camera pane. The split rectangle button switches layouts.
4. Pull the lights with a pinch, flick toward the tree and open your hand. The loose strand catches at the crown and wraps around the tree. Make a fist over the bows and stars, then open it during a throw to scatter the ornaments.
5. Choose **Snow**. The snowball matches the selected tree, even when you switch styles while holding it. Place a palm under the snowball, lift it near your mouth, then purse your lips as if blowing. Keep your lips visible. The studio responds to lip shape. A quick toss works too.
6. Once the tree has grown, hold a **V sign** with your index and middle fingers spread for half a second. A spark flies from your fingertips and writes **merry christmas!** in gold. To send a gold heart instead, touch both index fingertips together and both thumbs together in a heart shape. You can also cross one thumb and index fingertip above three curled fingers for a small finger heart. Hold that for about three quarters of a second. Lower your hand between greetings.
7. To write the greeting with a flurry of snow, hold the snowball in one palm, start with your other hand a couple of hand widths away, then clap the two together around the ball. You can also press **C** in Snow mode or hold the ball with one finger and tap with a second finger.

The star grows a bare tree. After that, you can follow the suggested order, choose a decoration, or replay one. Drag across the branches to turn them. Switching styles keeps placed decorations and changes their materials. Choose **Star** or reset to clear the scene. **Save tree** downloads a PNG of the illustration, including any visible greeting. It excludes the camera and controls.

Use a mouse or touchscreen to drag or tap any of the objects, including the snowball. With a keyboard, Tab to the object and press Enter. The arrow keys turn the tree. Escape cancels a grab.

## Framing and recording

The split rectangle switches between side-by-side and top-and-bottom layouts. The eye hides the gesture prompts, hand markers and throwing guides. Gesture control remains active. On narrow screens, open the three-dot menu for the frame selector and other controls.

| Frame | Recording dimensions |
| --- | --- |
| Fit | Current window proportions |
| 16:9 widescreen | 1920 × 1080 |
| 16:10 MacBook | 1920 × 1200 |
| 9:16 vertical | 1080 × 1920 |

Vertical starts with the camera above the tree. You can change the split independently. Turn on the camera and chimes before recording if you want them in your clip. Click **Record** and click the timer to stop. The preview includes the artwork and any enabled camera, with the controls and gesture prompts left out. Choose **Save video** for MP4 or WebM depending on browser support. **Last video** reopens the latest take until you record another one or close or reload the page.

## Camera

The hand and lip models process frames locally. The face tracker runs only in Snow mode. The studio never requests microphone access. The camera starts on request and the × beside the tracking status turns it off. If the camera is blocked, check permission for the browser and camera, or play by dragging.

## Editing

Serve this directory using `python3 -m http.server 8917 --bind 127.0.0.1` and open `http://127.0.0.1:8917/` to work with the source modules. Run `node build.mjs` after edits to refresh the portable HTML and version the site's imports together. No package installation is needed. Opening index.html directly from the filesystem or encountering a startup import error opens the portable build with the same frame selection.

The project uses Three.js r170, MediaPipe Tasks Vision with Hand Landmarker and Face Landmarker, Fraunces and DM Sans. Third-party licenses are in vendor and embedded in the portable build. The illustrated background and generation prompt are in assets/night.png and assets/night.md.
