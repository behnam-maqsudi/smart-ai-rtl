import test from 'node:test';
import assert from 'node:assert/strict';
import '../shared/sites.js';

const {
  DEFAULT_SETTINGS,
  normalizeHostname,
  matchSiteByHostname,
  migrateSettings
} = globalThis.AI_RTL_CONFIG;

test('normalizeHostname strips protocol, port, path, and www.', () => {
  assert.equal(normalizeHostname('https://www.ChatGPT.com/c/123'), 'chatgpt.com');
  assert.equal(normalizeHostname('claude.ai:443'), 'claude.ai');
  assert.equal(normalizeHostname(''), '');
});

test('matchSiteByHostname matches built-in and custom sites including subdomains', () => {
  const claude = matchSiteByHostname('claude.ai', []);
  assert.equal(claude && claude.id, 'claude');

  const subChat = matchSiteByHostname('sub.chatgpt.com', []);
  assert.equal(subChat && subChat.id, 'chatgpt');

  const custom = [{ id: 'custom-example.com', name: 'example.com', hosts: ['example.com'] }];
  assert.equal(matchSiteByHostname('docs.example.com', custom)?.id, 'custom-example.com');
  assert.equal(matchSiteByHostname('unknown.org', custom), null);

  // Google AI Mode matches only udm=50 / /aimode on www.google.com, never Docs/Search
  assert.equal(
    matchSiteByHostname('www.google.com', [], 'https://www.google.com/search?udm=50&q=test')?.id,
    'google-aimode'
  );
  assert.equal(
    matchSiteByHostname('www.google.com', [], 'https://www.google.com/search?q=weather'),
    null
  );
  assert.equal(
    matchSiteByHostname('docs.google.com', [], 'https://docs.google.com/document/d/1?udm=50'),
    null
  );
});

test('migrateSettings upgrades v1.1.x settings cleanly and is idempotent', () => {
  const v11 = {
    enabled: false,
    algorithm: 'full',
    theme: 'light',
    customSites: [
      { id: 'custom-claude.ai', name: 'claude.ai', hosts: ['claude.ai'], defaultEnabled: true },
      { id: 'custom-mysite.dev', name: 'mysite.dev', hosts: ['mysite.dev'] }
    ],
    siteStates: { 'custom-claude.ai': false, 'custom-mysite.dev': true },
    siteConfigs: { 'custom-claude.ai': { fontSize: 115 } }
  };

  const first = migrateSettings(v11);
  assert.equal(first.enabled, false);
  assert.equal(first.algorithm, 'full');
  assert.equal(first.theme, 'light');
  assert.deepEqual(first.pinnedSites, DEFAULT_SETTINGS.pinnedSites);
  assert.equal(first.lastActiveTab, DEFAULT_SETTINGS.lastActiveTab);
  // Official site promotion preserves state & config
  assert.equal(first.siteStates.claude, false);
  assert.equal(first.siteConfigs.claude.fontSize, 115);
  assert.equal(first.customSites.length, 1);
  assert.equal(first.customSites[0].id, 'custom-mysite.dev');

  // Idempotent on second run
  const second = migrateSettings(first);
  assert.deepEqual(second, first);
});
