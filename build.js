/* Bundles the app into one self-contained HTML file: dist/atimani.html
   Run:  node build.js
   NOTE: replacements use functions, not strings, so "$&", "$'" etc. inside the
   source code are never treated as replacement patterns. */
const fs = require('fs');
const path = require('path');

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const css = [
  read('assets/vendor/leaflet/leaflet.css'),
  read('assets/css/app.css')
].join('\n');
const js = ['assets/vendor/leaflet/leaflet.js', 'assets/js/satellite.js', 'assets/js/et.js', 'assets/js/station.js', 'assets/js/hazards.js', 'assets/js/app.js']
  .map(f => `/* ==== ${path.basename(f)} ==== */\n` + read(f).replace(/<\/script/gi, () => '<\\/script'))
  .join('\n');

let html = read('index.html')
  .replace(/\s*<link rel="stylesheet" href="assets\/[^"]+">/g, () => '')
  .replace(/\s*<script src="assets\/[^"]+"><\/script>/g, () => '');

// Embed the logo so the single file shows it without the assets folder.
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'assets/img/logo.png')).toString('base64');
html = html.split('assets/img/logo.png').join(logo);

html = html.replace('</head>', () => `<style>\n${css}\n</style>\n</head>`);
html = html.replace('</body>', () => `<script>\n${js}\n</script>\n</body>`);

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/atimani.html'), html);
console.log(`✓ dist/atimani.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
