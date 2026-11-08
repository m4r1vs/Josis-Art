/**
 * Code 128 barcodes (code set B), as drawn on the films' television rating labels.
 *
 * Printable ASCII is encoded directly; Latin-1 characters above 127 (ä, ö, ü, é, …) are encoded
 * as FNC4 + (character − 128), the ISO 8859-1 extension most scanners understand. Anything else
 * (control characters, characters beyond Latin-1) becomes "?".
 */

/** Bar / space widths (in modules, starting with a bar) of the symbol values 0–106 */
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212",
  "221213", "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221",
  "223211", "221132", "221231", "213212", "223112", "312131", "311222", "321122", "321221",
  "312212", "322112", "322211", "212123", "212321", "232121", "111323", "131123", "131321",
  "112313", "132113", "132311", "211313", "231113", "231311", "112133", "112331", "132131",
  "113123", "113321", "133121", "313121", "211331", "231131", "213113", "213311", "213131",
  "311123", "311321", "331121", "312113", "312311", "332111", "314111", "221411", "431111",
  "111224", "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111", "111242",
  "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311",
  "113141", "114131", "311141", "411131", "211412", "211214", "211232", "2331112"
]; // prettier-ignore

const START_B = 104;
const FNC4 = 100;
const STOP = 106;
/** Blank modules required on either side of the symbol */
const QUIET_ZONE = 10;

/** Symbol values for `text`: start, data, checksum, stop */
function symbolValues(text: string) {
  const values = [START_B];
  for (const char of text) {
    let code = char.codePointAt(0) ?? 63;
    if (code > 255) code = 63;
    if (code > 127) {
      values.push(FNC4);
      code -= 128;
    }
    values.push((code < 32 ? 63 : code) - 32);
  }
  // Weighted by position; the start character counts once
  const checksum = values.reduce((sum, value, i) => sum + value * Math.max(i, 1), 0) % 103;
  return [...values, checksum, STOP];
}

/**
 * The barcode for `text` as an SVG path in module units (bars are 1 high, quiet zones included):
 * draw it in a `0 0 {width} 1` viewBox with `preserveAspectRatio="none"`.
 */
export function code128(text: string) {
  let x = QUIET_ZONE;
  let path = "";
  for (const value of symbolValues(text)) {
    [...PATTERNS[value]].forEach((digit, i) => {
      const width = Number(digit);
      if (i % 2 === 0) path += `M${x} 0h${width}v1h-${width}z`;
      x += width;
    });
  }
  return { path, width: x + QUIET_ZONE };
}
