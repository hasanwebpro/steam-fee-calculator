/* Published as preset.js: visitors to the website start with an empty list. */
(function (root) {
  const preset = { id: 'public', items: [] };
  if (typeof module === 'object') module.exports = preset;
  else root.Preset = preset;
})(globalThis);
