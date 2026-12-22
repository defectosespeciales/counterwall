const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const createI18n = require('../js/i18n.js');

const { TEXTS, pick, t, use } = createI18n();
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('los dos idiomas tienen los mismos textos', () => {
  assert.deepEqual(Object.keys(TEXTS.es), Object.keys(TEXTS.en));
  for (const key of Object.keys(TEXTS.en)) assert.equal(typeof TEXTS.es[key], typeof TEXTS.en[key], key);
});

test('la página usa textos que existen y viene escrita en inglés', () => {
  const html = read('index.html');
  const keys = [...html.matchAll(/data-i18n(?:-label)?="(\w+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 30);
  for (const key of keys) assert.ok(key in TEXTS.en, key);
  for (const [, key, text] of html.matchAll(/data-i18n="(\w+)"[^>]*>([^<]*)</g)) assert.equal(text, TEXTS.en[key]);
});

test('elección del idioma', () => {
  assert.equal(pick(null, ['es-ES', 'en']), 'es');
  assert.equal(pick(null, ['es-419']), 'es');
  assert.equal(pick(null, ['en-US', 'es']), 'en');
  assert.equal(pick(null, ['fr-FR', 'de']), 'en');
  assert.equal(pick(null, ['ca', 'es', 'en']), 'es');
  assert.equal(pick(null, undefined), 'en');
  assert.equal(pick('en', ['es-ES']), 'en');
  assert.equal(pick('es', ['en-US']), 'es');
  assert.equal(pick('xx', ['es-ES']), 'es');
});

test('singular y plural', () => {
  use('en');
  assert.equal(t('wallsLeft', 1, 3), 'You have 1 wall left. The AI has 3.');
  use('es');
  assert.equal(t('wallsLeft', 1, 3), 'Te queda 1 muro. A la IA, 3.');
});
