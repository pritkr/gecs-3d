import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [{
    name: 'stream-rapier',
    apply: 'build',
    enforce: 'pre',
    transform(source, id) {
      if (!id.endsWith('/rapier3d-compat/rapier.mjs')) return;
      // Pinned compat 0.19.3 embeds an identical copy. Fail closed on binding changes.
      const code = source.replace(
        /\w+\.toByteArray\("AGFzbQ[A-Za-z0-9+/=]+"\)\.buffer/,
        '{module_or_path:campusWasmUrl}',
      );
      if (code === source) this.error('Review Rapier WASM initializer');
      return 'import campusWasmUrl from "./rapier_wasm3d_bg.wasm?url";\n' + code;
    },
  }],
  build: {
    target: 'es2022',
    ...(mode === 'campus' ? {
      outDir: 'dist-campus',
      copyPublicDir: false,
      rolldownOptions: { input: ['campus.html', 'world.html'] },
    } : {}),
  },
}));
