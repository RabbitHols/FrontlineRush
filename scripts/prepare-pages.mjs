import {readdir,rm,writeFile} from 'node:fs/promises';
// Archived recordings stay in the source repository; deploy only runtime sounds.
const active=new Set(['rubberduck-shot.wav','kenney-loss.wav','power-upp.mp3','README.md']);
for(const name of await readdir('dist/audio'))if(!active.has(name))await rm(`dist/audio/${name}`,{recursive:true});
await writeFile('dist/.nojekyll','');
