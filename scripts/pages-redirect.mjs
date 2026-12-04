// El sitio vive en el Worker (impostor.diegosalas.dev). Cloudflare Pages sigue
// compilando `main`; en ese build todo redirige al dominio nuevo para no dejar
// una copia sin modo online. Las previews de ramas y el build local no cambian.
import { writeFileSync } from 'node:fs';

if (process.env.CF_PAGES && process.env.CF_PAGES_BRANCH === 'main') {
  writeFileSync('dist/_redirects', '/* https://impostor.diegosalas.dev/:splat 301\n');
  console.log('Pages (main): redirige todo a https://impostor.diegosalas.dev');
}
