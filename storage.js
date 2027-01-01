/* Remembers the items between visits. The browser's localStorage is the only store. */
(function (root) {
  const KEY = 'steam-fee-calculator';

  const newItem = (id) => ({ id, name: `Item ${id}`, mode: 'receive', text: '', qty: 1 });
  const defaultState = () => ({ items: [newItem(1)] });

  function isItem(item) {
    return (
      Number.isInteger(item?.id) &&
      typeof item.name === 'string' &&
      (item.mode === 'buyer' || item.mode === 'receive') &&
      typeof item.text === 'string'
    );
  }

  const withQty = (item) => ({ ...item, qty: Number.isInteger(item.qty) && item.qty >= 1 ? item.qty : 1 });

  // Before quantities existed the preset entered three cases as three rows; fold them into one.
  function mergeCaseRows(items) {
    const isOldCase = (item) => item.qty === undefined && /^case [123]$/.test(item.name);
    const first = items.find(isOldCase);
    if (!first) return items;
    const same = (item) => isOldCase(item) && item.mode === first.mode && item.text === first.text;
    const qty = items.filter(same).length;
    if (qty < 2) return items;
    return items
      .filter((item) => item === first || !same(item))
      .map((item) => (item === first ? { ...item, name: 'case', qty } : item));
  }

  // `storage` is passed in so tests can run without a browser.
  function loadState(storage) {
    try {
      const saved = JSON.parse(storage.getItem(KEY));
      const usable =
        Array.isArray(saved?.items) &&
        saved.items.length > 0 &&
        saved.items.every(isItem);
      if (!usable) return defaultState();
      // Only these two are kept: older saves also held a game fee setting.
      const items = mergeCaseRows(saved.items).map(withQty);
      return { items, ...(typeof saved.preset === 'string' && { preset: saved.preset }) };
    } catch {
      // Blocked storage or damaged JSON: starting fresh is the only useful recovery.
      return defaultState();
    }
  }

  /** @returns {boolean} false when the browser refused to store the data */
  function saveState(storage, state) {
    try {
      storage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  const nextId = (items) => Math.max(...items.map((item) => item.id)) + 1;

  // The new item starts in whichever price box was used last.
  const appendItem = (items) => [...items, { ...newItem(nextId(items)), mode: items.at(-1).mode }];

  /** Adds a preset's items after the ones already priced, unless it was added before. */
  function applyPreset(state, preset) {
    if (preset.items.length === 0 || state.preset === preset.id) return state;
    const firstId = nextId(state.items);
    const added = preset.items.map(([name, text, qty = 1], index) => ({ id: firstId + index, name, mode: 'buyer', text, qty }));
    const kept = state.items.filter((item) => item.text.trim() !== '');
    return { preset: preset.id, items: [...kept, ...added] };
  }

  function filterItems(items, query) {
    const wanted = query.trim().toLowerCase();
    return items.filter((item) => item.name.toLowerCase().includes(wanted));
  }

  const api = { newItem, appendItem, applyPreset, filterItems, loadState, saveState };
  if (typeof module === 'object') module.exports = api;
  else root.Store = api;
})(globalThis);
