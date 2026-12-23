# Sheikhpura, in two 3D worlds

**Wander around GEC Sheikhpura, then zoom out to the railway, river ghats and Girihinda Hill.**

Try it now: **[gecs.pages.dev](https://gecs.pages.dev)** — no account or download needed. The two views are linked: choose **Other 3D places** in the campus, or **Campus game** in the miniature map.

## Pick a place and look around

- **Campus game:** walk, ride, or choose a campus destination. Look inside the academic building, find the courtyard and pond, and visit the Dandiya-night setup after dark.
- **Places around Sheikhpura:** fly between GEC, Sheikhpura Junction, the desk room, Ganga Ghat, Ratoiya and Girihinda. Drag to explore; use the place buttons to jump between landmarks.

The worlds are an invitation to notice details, not a survey map. Some landscapes and local scenes are interpretations. If you spot something worth correcting or adding, you can help make it better.

## Make it yours

You don't need a grand plan. Change one small thing: add a tree, adjust a doorway, give a room a detail you remember, or make a landmark easier to find. Then run the game and see how it feels.

If you use a coding agent, open this folder and start with a concrete request, for example:

> Find the Ganga Ghat model and add a few safe places to sit. Keep the path open, preserve the existing scale, and run the tests.

Or try: “Make the railway easier to recognize from above,” “Add a tiny detail to the campus courtyard,” or “Check whether mobile visitors can reach every destination.” Ask your agent to explain what it changed and how it checked the result. You can change the idea, keep the part you like, and share the rest.

## Run it on your computer

Install [Bun](https://bun.sh/), download this repository, then from this folder run:

```sh
bun install
bun run dev
```

Open the local address printed in the terminal. For a production-ready copy, run `bun run build`; the finished site is written to `dist-campus/`.

## Share a change

Small, thoughtful changes are welcome. Before sharing one, run `bun test` and `bun run build`. Please say what you changed, where to see it, and anything that is still an approximation. The project is released under the MIT License; see [LICENSE](LICENSE).

---

Made to be wandered through, questioned, and remade.