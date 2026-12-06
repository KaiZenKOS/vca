// French number formats, the same on every device.

// Put "sep" every 3 digits, from the right: "1234567" -> "1 234 567".
// A text that is not only digits ("NaN", "Infinity", "1e+21") stays as it is.
function group(whole, sep) {
  let out = '';
  for (let i = 0; i < whole.length; i++) {
    const c = whole[i];
    if (c < '0' || c > '9') return whole;
    if (i > 0 && (whole.length - i) % 3 === 0) out += sep;
    out += c;
  }
  return out;
}

export function num(v, digits = 0) {
  const [whole, decimals] = Math.abs(v).toFixed(digits).split('.');
  const grouped = group(whole, ' ');
  return (v < 0 ? '−' : '') + grouped + (decimals ? ',' + decimals : '');
}

export const euro = (v) => num(Math.round(v)) + ' €';

export const digitsFor = (signal) => (signal.digits === undefined ? 1 : signal.digits);

export const value = (signal, v) => num(v, digitsFor(signal)) + ' ' + signal.unit;
