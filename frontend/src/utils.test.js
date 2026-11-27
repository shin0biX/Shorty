import test from 'node:test';
import assert from 'node:assert/strict';
import { isHttpUrl, parseShortCode } from './utils.js';

test('accepts only HTTP(S) destinations', () => {
  assert.equal(isHttpUrl('https://example.com/path'), true);
  assert.equal(isHttpUrl('http://localhost:8000'), true);
  assert.equal(isHttpUrl('ftp://example.com'), false);
  assert.equal(isHttpUrl('javascript:alert(1)'), false);
  assert.equal(isHttpUrl('not a url'), false);
});

test('parses a bare short code', () => {
  assert.equal(parseShortCode(' alias123 '), 'alias123');
});

test('parses full short URLs without confusing query values for codes', () => {
  assert.equal(parseShortCode('https://shorty.example/alias123'), 'alias123');
  assert.equal(parseShortCode('https://shorty.example/alias123/'), 'alias123');
  assert.equal(parseShortCode('https://shorty.example/alias123?redirect=/foo'), 'alias123');
  assert.equal(parseShortCode('https://shorty.example/%61lias'), 'alias');
  assert.equal(parseShortCode('https://shorty.example/'), '');
});
