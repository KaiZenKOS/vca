// Copy the shared demo rules and data from the web demo into the app.
// src/core is not in git, so the code exists once (demo/assets): npm runs this file at install and before start.
const fs = require('fs');
const path = require('path');

const core = path.join(__dirname, 'src', 'core');
fs.mkdirSync(core, { recursive: true });
for (const file of ['data.js', 'engine.js', 'scenarios.js', 'store.js']) {
  fs.copyFileSync(path.join(__dirname, '..', 'demo', 'assets', file), path.join(core, file));
  console.log('copied', file);
}
