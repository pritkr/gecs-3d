// Run after vite build --mode campus. Only explicitly approved public files ship.
const out = "dist-campus";
const wasm = Array.from(new Bun.Glob("assets/rapier*.wasm").scanSync(out));
if (wasm.length !== 1) throw Error("Expected one physics binary");
const html = await Bun.file(out + "/campus.html").text();
await Bun.write(
  out + "/index.html",
  html.replace(
    "<head>",
    `<head>\n  <link rel="preload" href="/${wasm[0]}" as="fetch" type="application/wasm" crossorigin>`,
  ),
);
await Bun.file(out + "/campus.html").delete();
for (const file of new Bun.Glob("**/*").scanSync("public")) {
  const source = Bun.file("public/" + file);
  if (await source.exists()) await Bun.write(out + "/" + file, source);
}
