// French number formats, the same on every device.
export function num(v, digits = 0) {
  const [whole, decimals] = Math.abs(v).toFixed(digits).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (v < 0 ? '−' : '') + grouped + (decimals ? ',' + decimals : '');
}

export const euro = (v) => num(Math.round(v)) + ' €';

export const digitsFor = (signal) => (signal.digits === undefined ? 1 : signal.digits);

export const value = (signal, v) => num(v, digitsFor(signal)) + ' ' + signal.unit;
