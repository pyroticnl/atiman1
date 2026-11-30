/* Checks the Penman–Monteith engine against FAO-56 Example 18 (Brussels, 6 July).
   Run: node test/validate-et.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/et.js'), 'utf8'), ctx);
const r = ctx.TF.et.et0({ tmax: 21.5, tmin: 12.3, rhmax: 84, rhmin: 63, u2: 2.078, rs: 22.07,
                             lat: 50 + 48 / 60, z: 100, doy: 187 });
// Values printed in FAO-56, Example 18
const expect = { es: 1.997, ea: 1.409, delta: 0.122, gamma: 0.0666, Ra: 41.09, Rso: 30.90,
                 Rns: 16.99, Rnl: 3.71, Rn: 13.28, et0: 3.9 };
let ok = true;
for (const [k, v] of Object.entries(expect)) {
  const got = r[k], tol = k === 'et0' ? 0.05 : Math.max(0.01, Math.abs(v) * 0.01);
  const pass = Math.abs(got - v) <= tol; ok = ok && pass;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${k.padEnd(6)} got ${got.toFixed(4).padStart(9)}   FAO-56 ${v}`);
}
console.log(ok ? '\nAll values match FAO-56 Example 18.' : '\nMISMATCH'); process.exit(ok ? 0 : 1);
