import test from 'node:test';
import assert from 'node:assert/strict';
import '../core/detector.js';

const { detectDirection, hasRtlChar } = globalThis.AIRTL.detector;

test('detectDirection handles Persian, Arabic, English, mixed, and neutral lines', () => {
  assert.equal(detectDirection('سلام دنیا'), 'rtl');
  assert.equal(detectDirection('مرحبا بالعالم'), 'rtl');
  assert.equal(detectDirection('Hello world'), 'ltr');
  assert.equal(detectDirection('12345'), null);
  assert.equal(detectDirection('   '), null);
  assert.equal(detectDirection('۸)'), 'rtl');
  assert.equal(detectDirection('۲) Hello'), 'ltr');
  assert.equal(detectDirection('سلام hello'), 'rtl');
  assert.equal(detectDirection('API برای ترجمه متن'), 'rtl');
  assert.equal(detectDirection('How do you say کتاب in English?'), 'ltr');
  assert.equal(detectDirection('1'.repeat(600) + 'سلام'), 'rtl');
  assert.equal(detectDirection('<'.repeat(2500) + 'سلام'), 'rtl');
});

test('hasRtlChar detects Persian/Arabic letters without false-positives on ASCII', () => {
  assert.equal(hasRtlChar('سلام'), true);
  assert.equal(hasRtlChar('Hello 123'), false);
  assert.equal(hasRtlChar(''), false);
});
