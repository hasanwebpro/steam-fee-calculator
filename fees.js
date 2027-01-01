/*
 * Steam Market fee math for CS2 items. All amounts are whole cents, so rounding is exact.
 *
 *   steamFee = max(floor(R * 5%), 0.01)
 *   gameFee  = max(floor(R * 10%), 0.01)    (the CS2 fee)
 *   buyer    = R + steamFee + gameFee        (R = what the seller receives)
 */
(function (root) {
  const STEAM_PERCENT = 5;
  const GAME_PERCENT = 10;
  const PRICE_PATTERN = /^(\d+(\.\d{0,2})?|\.\d{1,2})$/;

  /** @returns {number | null} the price in cents, or null if the text is not a price */
  function toCents(text) {
    const trimmed = String(text).trim();
    if (!PRICE_PATTERN.test(trimmed)) return null;
    const cents = Math.round(Number(trimmed) * 100);
    return Number.isSafeInteger(cents) ? cents : null;
  }

  function fee(receive, percent) {
    return Math.max(Math.floor((receive * percent) / 100), 1);
  }

  /** @returns {{receive: number, steamFee: number, gameFee: number, buyer: number} | null} */
  function fromReceive(receive) {
    if (!receive) return null;
    const steamFee = fee(receive, STEAM_PERCENT);
    const gameFee = fee(receive, GAME_PERCENT);
    return { receive, steamFee, gameFee, buyer: receive + steamFee + gameFee };
  }

  /**
   * Because of the rounding some buyer prices cannot happen. Those resolve to the
   * closest lower price that can, so check `buyer` on the result.
   */
  function fromBuyer(buyer) {
    let low = 1;
    let high = buyer ?? 0;
    let best = null;
    // The buyer price only ever rises with `receive`, so a binary search works.
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      const sale = fromReceive(middle);
      if (sale.buyer <= buyer) {
        best = sale;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return best;
  }

  /** Fees are charged on every single sale, so multiply after rounding, never before. */
  function sumTotals(lines) {
    const totals = { count: 0, receive: 0, steamFee: 0, gameFee: 0, buyer: 0 };
    for (const { sale, qty } of lines) {
      if (!sale) continue;
      totals.count += qty;
      totals.receive += sale.receive * qty;
      totals.steamFee += sale.steamFee * qty;
      totals.gameFee += sale.gameFee * qty;
      totals.buyer += sale.buyer * qty;
    }
    return totals;
  }

  function formatCents(cents) {
    return (cents / 100).toFixed(2);
  }

  /**
   * Tidies a price box after each keystroke so it always reads like money ("16.00").
   * `previous` is what the box showed; `value` and `caret` are what the keystroke left.
   * @returns {{text: string, caret: number}}
   */
  function typedPrice(previous, value, caret) {
    const dot = previous.indexOf('.');
    // Deleting the decimal point itself only steps the cursor over it.
    if (dot !== -1 && caret === dot && value === previous.slice(0, dot) + previous.slice(dot + 1)) {
      return { text: previous, caret };
    }

    let kept = '';
    let at = 0; // where the cursor lands among the kept characters
    for (const [index, char] of [...value].entries()) {
      if ('$, '.includes(char)) continue;
      if (!/[\d.]/.test(char)) {
        return { text: previous, caret: Math.max(caret - value.length + previous.length, 0) };
      }
      if (char === '.' && kept.includes('.')) continue;
      kept += char;
      if (index < caret) at += 1;
    }
    // Nothing left, or the whole-number part was just deleted: empty the box.
    if (kept === '' || /^\.0+$/.test(kept)) return { text: '', caret: 0 };

    let [whole, decimals = ''] = kept.split('.');
    const zeros = whole.length - whole.replace(/^0+(?=\d)/, '').length;
    whole = whole.slice(zeros);
    at -= Math.min(zeros, at);
    if (whole === '') {
      whole = '0';
      at += 1;
    }
    const text = `${whole}.${(decimals + '00').slice(0, 2)}`;
    return { text, caret: Math.min(at, text.length) };
  }

  const api = { STEAM_PERCENT, GAME_PERCENT, toCents, fromReceive, fromBuyer, sumTotals, formatCents, typedPrice };
  if (typeof module === 'object') module.exports = api;
  else root.Fees = api;
})(globalThis);
