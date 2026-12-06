// Copy the shared demo rules and data from the web demo into the app.
const fs = require('fs');
const path = require('path');

for (const file of ['data.js', 'engine.js', 'scenarios.js', 'store.js']) {
  fs.copyFileSync(path.join(__dirname, '..', 'demo', 'assets', file), path.join(__dirname, 'src', 'core', file));
  console.log('copied', file);
}
