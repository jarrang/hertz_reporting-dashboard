/* Round decimal strings directly: half up, without binary floating-point rounding. */
function sfmcDecimal_(value, scale) {
  const match = String(value).match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!match) throw new Error('Unsupported decimal format from GA4.');
  const whole = match[2].replace(/^0+(?=\d)/, '');
  const fraction = (match[3] || '').padEnd(scale + 1, '0');
  const digits = (whole + fraction.slice(0, scale)).split('');
  if (fraction[scale] >= '5') {
    let index = digits.length - 1;
    while (index >= 0 && digits[index] === '9') digits[index--] = '0';
    if (index < 0) digits.unshift('1');
    else digits[index] = String(Number(digits[index]) + 1);
  }
  const result = digits.join('').replace(/^0+(?=\d)/, '').padStart(scale + 1, '0');
  const integerPart = result.slice(0, -scale);
  if (integerPart.length > 18 - scale) throw new Error('Decimal exceeds SFMC field precision.');
  const sign = match[1] && /[1-9]/.test(result) ? '-' : '';
  return sign + integerPart + '.' + result.slice(-scale);
}
