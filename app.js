/* React UI. Written with createElement so the page needs no build step. */
(function () {
  const { createElement: h, Fragment, useState, useEffect } = React;
  const { toCents, fromReceive, fromBuyer, sumTotals, formatCents, typedPrice } = Fees;
  const { newItem, appendItem, applyPreset, filterItems, loadState, saveState } = Store;

  const money = (cents) => `$${formatCents(cents)}`;

  // Each item stores only what was typed and in which box; everything else is derived.
  function priceItem(item) {
    const cents = toCents(item.text);
    if (cents === null) return null;
    return item.mode === 'buyer' ? fromBuyer(cents) : fromReceive(cents);
  }

  const MAX_QTY = 9999;

  const BinIcon = () =>
    h(
      'svg',
      { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true },
      h('path', { d: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13' }),
    );

  const Chevron = ({ d }) =>
    h(
      'svg',
      { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 3, 'aria-hidden': true },
      h('path', { d }),
    );

  function Quantity({ name, value, onChange }) {
    // Holds what is being typed, so the box can be emptied while retyping.
    const [draft, setDraft] = useState(null);
    const step = (by) => {
      setDraft(null);
      onChange(Math.min(Math.max(value + by, 1), MAX_QTY));
    };
    const button = (path, label, by, disabled) =>
      h(
        'button',
        { type: 'button', 'aria-label': `${label} ${name}`, onClick: () => step(by), disabled },
        h(Chevron, { d: path }),
      );

    return h(
      'span',
      { className: 'qty' },
      h('input', {
        type: 'text',
        inputMode: 'numeric',
        'aria-label': `Quantity of ${name}`,
        value: draft ?? value,
        onChange: (event) => {
          const text = event.target.value.replace(/\D/g, '').slice(0, String(MAX_QTY).length);
          setDraft(text);
          if (Number(text) >= 1) onChange(Number(text));
        },
        onFocus: (event) => event.target.select(),
        onBlur: () => setDraft(null),
        // The keyboard arrows do the same as the on-screen ones.
        onKeyDown: (event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          step(event.key === 'ArrowUp' ? 1 : -1);
        },
      }),
      button('M6 15l6-6 6 6', 'One more', 1, value >= MAX_QTY),
      button('M6 9l6 6 6-6', 'One less', -1, value <= 1),
    );
  }

  function PriceInput({ label, mode, item, sale, onChange, onEnter, autoFocus }) {
    const typedHere = item.mode === mode;
    const computed = sale ? formatCents(mode === 'buyer' ? sale.buyer : sale.receive) : '';
    // Prices saved before the boxes tidied themselves may still read "16".
    const cents = toCents(item.text);
    const typed = cents === null ? item.text : formatCents(cents);
    const shown = typedHere ? typed : computed;
    return h('input', {
      className: `price ${mode}`,
      type: 'text',
      inputMode: 'decimal',
      placeholder: '0.00',
      'aria-label': `${label} for ${item.name}`,
      autoFocus,
      value: shown,
      onChange: (event) => {
        const box = event.target;
        const { text, caret } = typedPrice(shown, box.value, box.selectionStart);
        // Written straight to the box so React does not move the cursor to the end.
        box.value = text;
        box.setSelectionRange(caret, caret);
        if (text !== shown) onChange({ mode, text });
      },
      onFocus: (event) => event.target.select(),
      // Without this the click that focuses the box drops the selection made above.
      onMouseUp: (event) => event.preventDefault(),
      onKeyDown: (event) => {
        if (event.key === 'Enter') onEnter();
      },
    });
  }

  function ItemRow({ item, sale, focused, canRemove, onChange, onEnter, onRemove }) {
    const price = (label, mode) =>
      h(PriceInput, { label, mode, item, sale, onChange, onEnter, autoFocus: focused && item.mode === mode });
    return h(
      'li',
      { className: 'row item' },
      h('input', {
        className: 'item-name',
        'aria-label': 'Item name',
        value: item.name,
        onChange: (event) => onChange({ name: event.target.value }),
      }),
      h(Quantity, { name: item.name, value: item.qty, onChange: (qty) => onChange({ qty }) }),
      price('Buyer pays', 'buyer'),
      price('You receive', 'receive'),
      h(
        'span',
        {
          className: 'line-total',
          title: sale ? `Fees on each one: Steam ${money(sale.steamFee)}, CS2 ${money(sale.gameFee)}` : undefined,
        },
        sale && money(sale.receive * item.qty),
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'icon remove',
          title: 'Remove',
          'aria-label': `Remove ${item.name}`,
          onClick: onRemove,
          disabled: !canRemove,
        },
        h(BinIcon),
      ),
    );
  }

  function Total({ rows }) {
    const totals = sumTotals(rows.map(({ item, sale }) => ({ sale, qty: item.qty })));

    return h(
      'div',
      { className: 'total', role: 'group', 'aria-label': 'Total' },
      h('span', null, 'You receive'),
      h('strong', null, money(totals.receive)),
    );
  }

  // The logo: a case-shaped hexagon with one arrow each way, for "buyer pays" and "you receive".
  const Logo = () =>
    h(
      'svg',
      { className: 'logo', viewBox: '0 0 48 48', 'aria-hidden': true },
      h('path', { className: 'logo-shell', d: 'M24 2 43 13v22L24 46 5 35V13z' }),
      h('path', { className: 'logo-out', d: 'M14 19h19l-6-6' }),
      h('path', { className: 'logo-in', d: 'M34 29H15l6 6' }),
    );

  const SiteHeader = () =>
    h(
      'header',
      { className: 'bar' },
      h(
        'div',
        { className: 'brand' },
        h(Logo),
        h('h1', null, h('strong', null, 'STEAM FEE'), ' ', h('span', null, 'CALCULATOR')),
      ),
    );

  function App() {
    const [state, setState] = useState(() => applyPreset(loadState(window.localStorage), Preset));
    const [saveFailed, setSaveFailed] = useState(false);
    const [query, setQuery] = useState('');
    // Which row takes the cursor when it appears: on load, the first one still empty.
    const [focusId, setFocusId] = useState(() => state.items.find((item) => item.text === '')?.id);

    useEffect(() => {
      setSaveFailed(!saveState(window.localStorage, state));
    }, [state]);

    const setItems = (items) => setState((current) => ({ ...current, items }));
    const changeItem = (id, changes) =>
      setItems(state.items.map((item) => (item.id === id ? { ...item, ...changes } : item)));

    // Save the list and move the cursor to the new row.
    function addRow(items) {
      const known = new Set(state.items.map((item) => item.id));
      setFocusId(items.find((item) => !known.has(item.id)).id);
      // A new row must not be hidden by an old search.
      setQuery('');
      setItems(items);
    }

    function clearAll() {
      if (!window.confirm('Remove all items? This cannot be undone.')) return;
      setFocusId(1);
      setQuery('');
      setItems([newItem(1)]);
    }

    const rows = state.items.map((item) => ({ item, sale: priceItem(item) }));
    const shown = new Set(filterItems(state.items, query).map((item) => item.id));

    return h(
      Fragment,
      null,
      h(SiteHeader),
      h(
        'main',
        { className: 'app' },
        h(
          'div',
          { className: 'summary' },
          h(Total, { rows }),
          h(
            'div',
            { className: 'tools' },
            h('input', {
              type: 'search',
              className: 'search',
              placeholder: 'Search items',
              'aria-label': 'Search items',
              value: query,
              onChange: (event) => setQuery(event.target.value),
            }),
            h('button', { type: 'button', className: 'link', onClick: clearAll }, 'Clear all'),
            h('button', { type: 'button', className: 'add', onClick: () => addRow(appendItem(state.items)) }, '+ Add item'),
          ),
        ),
        saveFailed && h('p', { className: 'hint', role: 'alert' }, 'This browser is not saving your items.'),
        // The column names live inside the scrolling box so they always line up with the rows.
        h(
          'div',
          { className: 'table' },
          h(
            'div',
            { className: 'row heads', 'aria-hidden': true },
            h('span', null, `Item (${state.items.length})`),
            h('span', null, 'Quantity'),
            h('span', null, 'Buyer pays $'),
            h('span', null, 'You get $'),
            h('span', { className: 'line-total' }, 'Total'),
          ),
          h(
            'ul',
            { className: 'items' },
            rows
              .filter(({ item }) => shown.has(item.id))
              .map(({ item, sale }) =>
                h(ItemRow, {
                  key: item.id,
                  item,
                  sale,
                  focused: item.id === focusId,
                  canRemove: state.items.length > 1,
                  onChange: (changes) => changeItem(item.id, changes),
                  onEnter: () => addRow(appendItem(state.items)),
                  onRemove: () => setItems(state.items.filter((other) => other.id !== item.id)),
                }),
              ),
            shown.size === 0 && h('li', { className: 'none' }, 'No items match your search.'),
          ),
        ),
      ),
    );
  }

  // The size is fixed, so Ctrl+scroll and Ctrl +/- do nothing. Ctrl+0 still resets the browser's own zoom.
  window.addEventListener('wheel', (event) => event.ctrlKey && event.preventDefault(), { passive: false });
  window.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && ['+', '-', '=', '_'].includes(event.key)) event.preventDefault();
  });

  // The explanation under the calculator is for web visitors; the desktop shortcut stays app-only.
  if (window.location.protocol === 'file:') document.querySelector('.about')?.remove();

  ReactDOM.createRoot(document.getElementById('root')).render(h(App));
})();
