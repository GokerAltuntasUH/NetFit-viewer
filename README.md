# NetFit Viewer

A static browser interface for a graph attention workshop, with a dropdown selecting five focused viewers.

## Licence and scope

NetFit Viewer is released under the [MIT Licence](LICENSE). It covers the project's code, documentation, examples and tests in this repository, including all five viewers. Viewer 4's independent tabular Q-learning implementation and Viewer 5's parametric ramp-and-staircase algorithm and DXF exporter are included in full.

**The original NetFit research solution and its training algorithms are excluded.** They are separate works, are not distributed in this repository and are not licensed by this release. This distinction places no additional restrictions on the MIT-licensed viewer code.

Keep the copyright and permission notice in copies or substantial portions of the software. Third-party material remains subject to the terms in [Third-party notices](THIRD_PARTY_NOTICES.md).

## AI notice

NetFit Viewer was generated using OpenAI models. AI was used to generate and refine the application code and documentation under the project author's direction.

## Dependencies and attribution

The browser app uses local JavaScript, HTML, CSS and system fonts. The DXF exporter writes the file directly. It includes no Autodesk software, CAD library or DWG converter.

MazeViewer implements MT19937 sampling locally. See [third-party notices](THIRD_PARTY_NOTICES.md) for the upstream credits and terms. Node.js runs the tests with its built-in modules. Python and NumPy are only needed to regenerate the maze test data.

## Viewer: 1 - graph observations

Open `index.html` in a browser and select **Viewer: 1**, or open `index.html#observations` directly. No installation, server, build, or Colab connection is required.

- Start with the included example (seed 42, road-node jitter 6), or open an individual `graph-workshop-scenario` JSON exported by the notebook.
- Select a node from the dropdown or click it in the graph to update the inspector and highlight incoming messages. Graph nodes also support keyboard focus and Enter/Space. Use **Open neighbourhood** to open the details pop-up; selecting nodes does not open it.
- Inspect road-node x/y coordinates and the readable node type. Displayed coordinates are rounded to three decimals; calculations use the original values.
- Compare bidirectional road messages with one-way messages following JSON source-to-target storage order. One-way mode is an illustrative experiment, not real road direction or a learned policy.
- Toggle self-messages separately. Neighbour counts exclude the selected node; message counts include its self-message when enabled.

All parsing and geometry run in the browser. Files are not uploaded to a server, and loaded data is not persisted across reloads. Invalid files produce an error while retaining the previous valid scene. Extract a single JSON scene from a bulk ZIP before loading it; manifests and ZIP files are not accepted.

The interactive import limits are 5 MB, 5,000 nodes, 12,000 roads, 1,500 axis-aligned rectangular buildings. Use smaller layouts for classroom inspection.

## Viewer: 2 - actions and rewards

Select **Viewer: 2**, or open `index.html#actions`. Use the included example or load an individual scenario JSON independently of Viewer: 1.

- Select a road node, then use the on-screen arrows or keyboard arrow keys to move it one unit along x or y. Keyboard movement is active only in Viewer: 2 and does not override native form controls.
- Physical road segments follow their endpoints. Red segments mark the exact length inside buildings; orange segments mark roads outside the site. Buildings remain fixed. No message arrows or neighbourhood connections are shown.
- Watch the current score and last move reward (new score minus previous score). A positive reward means an improvement. Undo reverses one move; Reset restores the loaded layout.
- The length cards count each physical road once. The score reproduces the source calculation: `-(0.4 * intersection penalty length + 0.6 * off-site penalty length)`. It counts both stored road directions and road self-edges, including the `0.0001` minimum for a building contact. Coordinates and moves use float32 precision. Movements are not clamped to the site.
- Expand the scoring explanation or road-building intersection table for details. These are intersection lengths, not surface areas. No training is performed.

Viewer: 2 owns a separate copy of its scenario; its moves do not change Viewer: 1.

## Viewer: 3 - actions with ghost edges

Select **Viewer: 3**, or open `index.html#ghosts`. It has the same unit-step movement, scores, rewards, undo, reset, and local JSON loading as Viewer: 2, with an independent scene.

- Dashed purple **ghost edges** are directed **obstacle-context links** from all four corners of an intersected building to both endpoints of the intersecting road. Purple corner dots identify their fixed sources; only road nodes can be selected or moved.
- Links update after every movement, undo, reset, or scenario load. Boundary contacts count as intersections. A corner-to-endpoint link appears once even if several roads produce it.
- Use **Show ghost edges** to hide or reveal the links. The link count describes the current geometry, including when the overlay is hidden.
- Ghost edges provide information about obstacles. They are not physical roads or attention weights, and they do not contribute to the movement score. The physical length cards and scoring rules remain the same as Viewer: 2.

Each viewer retains its own loaded scenario and selection when switching views. Movement histories are independent, and reloads restore the built-in example.

## Viewer: 4 - MazeViewer

Select **Viewer: 4 - MazeViewer**, or open `index.html#maze`. This ports the notebook playbox to a standalone browser view of the same 5x5 maze.

- Each open position contains four directional Q-values. Use the arrow buttons or keyboard arrows for a manual learning step; **Agent step** uses epsilon-greedy exploration and random tie-breaking.
- **New episode** returns to the start, retaining Q and decaying epsilon. Episodes stop at the exit or 100 moves. **Apply & reset** applies ordinary, exit and wall rewards, initial Q, learning rate, discount factor, and the seed, then restarts learning. Decimal values are preserved. Wall reward includes attempts to leave the maze.
- Symbolic and numeric equations appear below the grid. Gold identifies the new Q-value; purple identifies the next-state maximum actually used, including surviving ties. Overwritten values remain neutral; terminal moves use zero future value.
- **Learning rate (alpha)** and **Discount factor (gamma)** accept values from 0 to 1. Teal links alpha's control to its symbolic and numeric equation terms; rose links gamma's. Alpha 0 freezes the estimates, alpha 1 uses the full target, gamma 0 ignores future value, and gamma 1 uses it without discounting. Edits take effect with **Apply & reset**; a pending edit does not change the equation for a move already taken.
- Defaults match the notebook: alpha 0.1, gamma 0.9, epsilon 1.0 with decay 0.99 and minimum 0.01. The local MT19937 generator follows NumPy RandomState sampling for repeatable agent decisions. Switching viewers preserves the maze session. The road-graph viewers keep their own independent state.
- MazeViewer uses its built-in maze; road-scenario JSON import belongs to Viewers 1-3. No Python, notebook connection, build or network request is required.

## Viewer: 5 - Ramp and staircase

Open `index.html#ramp` or select **Viewer: 5 - Ramp and staircase**. Edit stair surface width S (30 cm), length per diagonal L (1250 cm) and offset per side O (150 cm). Use S > 0, L > 5S and O >= 0. Invalid edits leave the last valid plan and dimensions visible. **Reset defaults** restores the starting values.

The plan fits the available space at a uniform scale. Changing O extends both sides while preserving the diagonal geometry. Dashed lines show stair portions within the ramp footprints. Hover over a stair segment to see its line names. The angle is measured in plan.

**Export DXF** downloads `netfit-ramp-staircase.dxf` locally. The browser writes ASCII DXF R2000 directly from the current valid plan. No external CAD software, account, library or network connection is required for export. Invalid edits disable the button until corrected.

Each final segment becomes one editable model-space LINE on the RAMP, STAIRS or BOUNDARY layer. The file uses centimetres at 1:1 scale (`$INSUNITS = 5`), with Y increasing upwards from the lower edge. CONTINUOUS and DASHED are defined in the file. The dash pattern uses a 12 cm stroke and 8 cm gap, scaled down on short segments. For DWG, convert separately with a compatible converter and retain centimetres with scale factor 1.

Run `node tests/ramp-core.test.cjs` to check dimensions, symmetry, clipping, overlap removal, the open turn and input validation. Run `node tests/ramp-dxf.test.cjs` to check the exported units, coordinates, layers and line types.

## Files

- `index.html`, `styles.css`, `app.js`: interface, graph rendering, and node inspection.
- `graph.js`: shared validation and message-edge helpers. Context-edge helpers are retained for later work but are not used by Viewer: 1. Viewer: 3 derives its context links from the current scoring intersections.
- `actions-core.js`: pure clipping, scoring, unit-step movement, undo, and reset.
- `actions-view.js`: shared movement interface with separate Viewer: 2 and Viewer: 3 sessions; ghost-edge rendering is exclusive to Viewer: 3.
- `maze-core.js`, `maze-view.js`: isolated Q-learning logic, deterministic RNG, maze controls and linked equations.
- `ramp-core.js`, `ramp-view.js`: supplied Step 10 geometry adapted for offline scripts, with separate SVG rendering and controls.
- `ramp-dxf.js`: dependency-free DXF writer for Viewer 5.
- `example.js`: built-in workshop-generator scene; embedded so opening local files works without fetching JSON.
- `tests/graph.test.cjs`: dependency-free geometry/graph checks; run `node tests/graph.test.cjs`.
- `tests/app.test.cjs`: isolated DOM test double for control and import behaviour; run `node tests/app.test.cjs`. This does not replace a visual browser check.

Additional checks: `node tests/actions-core.test.cjs` compares 66 scores against fixtures produced by the original Python scoring function and checks movement and contact cases. `node tests/actions-view.test.cjs` checks controls, keyboard scoping, import handling, scene isolation, and Viewer: 3 ghost-edge direction, deduplication, boundary contacts, and live updates using a DOM test double. Reference values are stored in `tests/scoring-reference.json`.

## Static hosting

All assets use relative paths and are suitable for a GitHub Pages project site. Keep `index.html`, `styles.css`, all top-level JavaScript files, `LICENSE` and `THIRD_PARTY_NOTICES.md` together in the published directory. No server-side runtime or build step is required. The built-in example also works when opening `index.html` locally.

Maze checks: `node tests/maze-core.test.cjs` compares a full seeded training run against NumPy fixtures and checks updates/settings/color links. `node tests/maze-view.test.cjs` checks the fourth viewer, controls, keyboard scope, equations and session isolation.
