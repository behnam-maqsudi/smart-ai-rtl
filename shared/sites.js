(function (root) {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    autoDetectAllSites: false,
    language: 'fa', // 'fa' | 'ar' | 'en'
    theme: 'auto', // 'auto' (device) | 'dark' | 'light'
    palette: 'ink', // 'ink' | 'term' | 'sage' | 'feroze' | 'graphite'
    algorithm: 'smart', // 'smart' | 'auto' | 'full'
    reverseArrows: true,
    protectCodeBlocks: true,
    fontFamily: 'vazirmatn', // 'vazirmatn' | 'system-persian' | 'tahoma' | 'inherit'
    fontSize: 100, // percentage: 85..130
    showCurrentSiteFirst: true,
    pinnedSites: [], // [siteId]
    lastActiveTab: 'sites', // 'sites' | 'settings'
    siteStates: {}, // { [siteId]: boolean }
    siteConfigs: {}, // { [siteId]: { algorithm?, fontFamily?, fontSize? } }
    customSites: [] // [{ id, name, category: 'custom', url, hosts: [hostname], defaultEnabled: true }]
  };

  const SUPPORTED_SITES = [
    // AI Assistants
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      category: 'ai',
      url: 'https://chatgpt.com',
      hosts: ['chatgpt.com', 'chat.openai.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '[data-user-message-bubble]', '[data-dil-response]', '[data-message-author-role]', '.markdown', '.prose'],
        extraBlocks: ['[data-d-component="text"]', '.ProseMirror > p'],
        inputs: ['#prompt-textarea', '.ProseMirror', 'textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code', '[data-code-block="true"]']
      }
    },
    {
      id: 'claude',
      name: 'Claude',
      category: 'ai',
      url: 'https://claude.ai',
      hosts: ['claude.ai'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.font-claude-message', '.prose', '[data-testid="user-message"]'],
        extraBlocks: ['[data-testid="user-message"] p', '.font-claude-response p'],
        inputs: ['.ProseMirror', '[contenteditable="true"]', 'textarea'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'gemini',
      name: 'Gemini',
      category: 'ai',
      url: 'https://gemini.google.com',
      hosts: ['gemini.google.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', 'message-content', '.model-response-text', '.query-text', '.markdown'],
        extraBlocks: ['.query-text-line', 'message-content p'],
        inputs: ['.ql-editor', '[contenteditable="true"]', 'textarea'],
        codeBlocks: ['pre', 'code', 'code-block']
      }
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      category: 'ai',
      url: 'https://chat.deepseek.com',
      hosts: ['chat.deepseek.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.ds-markdown', '.fbb737a4'],
        extraBlocks: ['.ds-markdown-paragraph'],
        inputs: ['textarea'],
        codeBlocks: ['pre', 'code', '.md-code-block']
      }
    },
    {
      id: 'perplexity',
      name: 'Perplexity',
      category: 'ai',
      url: 'https://www.perplexity.ai',
      hosts: ['perplexity.ai', 'www.perplexity.ai'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.prose', '[dir]'],
        inputs: ['[contenteditable="true"]', 'textarea'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'grok',
      name: 'Grok',
      category: 'ai',
      url: 'https://grok.com',
      hosts: ['grok.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.message-bubble', '.prose'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'qwen',
      name: 'Qwen Chat',
      category: 'ai',
      url: 'https://chat.qwen.ai',
      hosts: ['chat.qwen.ai', 'qwen.ai'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.markdown-body', '.prose'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'kimi',
      name: 'Kimi Chat',
      category: 'ai',
      url: 'https://www.kimi.com',
      hosts: ['www.kimi.com', 'kimi.com', 'kimi.moonshot.cn'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.markdown', '.prose'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'duckai',
      name: 'Duck.ai',
      category: 'ai',
      url: 'https://duck.ai',
      hosts: ['duck.ai'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.prose', 'article'],
        inputs: ['textarea'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'zai',
      name: 'Z.ai (GLM)',
      category: 'ai',
      url: 'https://chat.z.ai',
      hosts: ['z.ai', 'chat.z.ai'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.markdown-prose', '.prose'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'copilot',
      name: 'Microsoft Copilot',
      category: 'ai',
      url: 'https://copilot.com',
      hosts: ['copilot.com', 'copilot.microsoft.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '[data-content="ai-message"]', '[data-content="user-message"]'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'poe',
      name: 'Poe',
      category: 'ai',
      url: 'https://poe.com',
      hosts: ['poe.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '[class*="Markdown"]', '[class*="Message"]'],
        inputs: ['textarea'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'huggingface',
      name: 'HuggingChat',
      category: 'ai',
      url: 'https://huggingface.co/chat',
      hosts: ['huggingface.co'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.prose'],
        inputs: ['textarea'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'mistral',
      name: 'Le Chat (Mistral)',
      category: 'ai',
      url: 'https://chat.mistral.ai',
      hosts: ['chat.mistral.ai'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.prose'],
        inputs: ['textarea'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'aistudio',
      name: 'Google AI Studio',
      category: 'ai',
      url: 'https://aistudio.google.com',
      hosts: ['aistudio.google.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.markdown', 'ms-cmark-node'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'google-aimode',
      name: 'Google AI Mode',
      category: 'ai',
      url: 'https://www.google.com/search?udm=50',
      hosts: ['www.google.com', 'google.com'],
      exactHost: true,
      urlMatch: /(?:[?&]udm=50\b|\/aimode\b)/i,
      defaultEnabled: true,
      selectors: {
        containers: ['main', '#rcnt', '#center_col', '[role="main"]'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'notebooklm',
      name: 'NotebookLM',
      category: 'ai',
      url: 'https://notebooklm.google.com',
      hosts: ['notebooklm.google.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['main', '.chat-message', '.note-content'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },

    // Productivity & Dev Sites
    {
      id: 'notion',
      name: 'Notion',
      category: 'productivity',
      url: 'https://www.notion.so',
      hosts: ['notion.so', 'www.notion.so', 'notion.site', 'app.notion.com'],
      defaultEnabled: false,
      selectors: {
        containers: ['.notion-page-content', '[data-block-id]'],
        inputs: ['[contenteditable="true"]'],
        codeBlocks: ['.notion-code-block', 'pre', 'code']
      }
    },
    {
      id: 'github',
      name: 'GitHub',
      category: 'dev',
      url: 'https://github.com',
      hosts: ['github.com'],
      defaultEnabled: false,
      selectors: {
        containers: ['.markdown-body', '.comment-body'],
        inputs: ['textarea'],
        codeBlocks: ['pre', 'code', '.highlight']
      }
    },

    // Social & Messaging
    {
      id: 'telegram',
      name: 'Telegram Web',
      category: 'social',
      url: 'https://web.telegram.org',
      hosts: ['web.telegram.org'],
      defaultEnabled: true,
      selectors: {
        containers: ['.message', '.text-content'],
        inputs: ['[contenteditable="true"]', '.input-message-input'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Web',
      category: 'social',
      url: 'https://web.whatsapp.com',
      hosts: ['web.whatsapp.com'],
      defaultEnabled: true,
      selectors: {
        containers: ['.selectable-text', '[data-testid="msg-container"]'],
        inputs: ['[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'x',
      name: 'X (Twitter)',
      category: 'social',
      url: 'https://x.com',
      hosts: ['x.com', 'twitter.com'],
      defaultEnabled: false,
      selectors: {
        containers: ['[data-testid="tweetText"]'],
        inputs: ['[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    },
    {
      id: 'reddit',
      name: 'Reddit',
      category: 'social',
      url: 'https://www.reddit.com',
      hosts: ['reddit.com', 'www.reddit.com'],
      defaultEnabled: false,
      selectors: {
        containers: ['shreddit-post', '[slot="text-body"]', '.md'],
        inputs: ['textarea', '[contenteditable="true"]'],
        codeBlocks: ['pre', 'code']
      }
    }
  ];

  function normalizeHostname(host) {
    return String(host || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .replace(/:\d+$/, '')
      .replace(/^www\./, '');
  }

  function getAllSites(customSites) {
    const custom = Array.isArray(customSites) ? customSites : [];
    return [...custom, ...SUPPORTED_SITES];
  }

  function matchFromList(hostname, list, url) {
    const cleanHost = normalizeHostname(hostname);
    if (!cleanHost) return null;
    return (
      list.find((site) => {
        const hostOk = (site.hosts || []).some((h) => {
          const cleanTarget = normalizeHostname(h);
          if (!cleanTarget) return false;
          return site.exactHost
            ? cleanHost === cleanTarget
            : cleanHost === cleanTarget || cleanHost.endsWith('.' + cleanTarget);
        });
        if (!hostOk) return false;
        if (site.urlMatch) {
          return typeof url === 'string' && site.urlMatch.test(url);
        }
        return true;
      }) || null
    );
  }

  function matchSiteByHostname(hostname, customSites, url) {
    return matchFromList(hostname, getAllSites(customSites), url);
  }

  /**
   * Migrate stored settings across extension updates:
   * - Merges new DEFAULT_SETTINGS keys without clobbering user preferences
   * - Deduplicates customSites and promotes any custom site now covered by SUPPORTED_SITES,
   *   carrying over the user's siteStates and siteConfigs to the official site ID.
   */
  function migrateSettings(existing) {
    const raw = existing && typeof existing === 'object' ? existing : {};
    const merged = { ...DEFAULT_SETTINGS, ...raw };

    const nextStates =
      raw.siteStates && typeof raw.siteStates === 'object' && !Array.isArray(raw.siteStates)
        ? { ...raw.siteStates }
        : {};
    const nextConfigs =
      raw.siteConfigs && typeof raw.siteConfigs === 'object' && !Array.isArray(raw.siteConfigs)
        ? { ...raw.siteConfigs }
        : {};

    const rawCustom = Array.isArray(raw.customSites) ? raw.customSites : [];
    const seenCustomHosts = new Set();
    const nextCustom = [];

    for (const site of rawCustom) {
      if (!site || typeof site !== 'object') continue;
      const hosts = Array.isArray(site.hosts) ? site.hosts.map(normalizeHostname).filter(Boolean) : [];
      if (hosts.length === 0) continue;

      const primaryHost = hosts[0];
      const official = matchFromList(primaryHost, SUPPORTED_SITES);
      if (official) {
        if (
          Object.prototype.hasOwnProperty.call(nextStates, site.id) &&
          !Object.prototype.hasOwnProperty.call(nextStates, official.id)
        ) {
          nextStates[official.id] = Boolean(nextStates[site.id]);
        }
        delete nextStates[site.id];

        if (
          nextConfigs[site.id] &&
          typeof nextConfigs[site.id] === 'object' &&
          !nextConfigs[official.id]
        ) {
          nextConfigs[official.id] = { ...nextConfigs[site.id] };
        }
        delete nextConfigs[site.id];
        continue;
      }

      if (seenCustomHosts.has(primaryHost)) {
        delete nextStates[site.id];
        delete nextConfigs[site.id];
        continue;
      }
      seenCustomHosts.add(primaryHost);

      nextCustom.push({
        id: site.id || `custom-${primaryHost}`,
        name: site.name || primaryHost,
        category: 'custom',
        url: site.url || `https://${primaryHost}`,
        hosts,
        defaultEnabled: site.defaultEnabled !== undefined ? Boolean(site.defaultEnabled) : true
      });
    }

    if (!['smart', 'auto', 'full'].includes(merged.algorithm)) {
      merged.algorithm = DEFAULT_SETTINGS.algorithm;
    }

    merged.siteStates = nextStates;
    merged.siteConfigs = nextConfigs;
    merged.customSites = nextCustom;
    return merged;
  }

  root.AI_RTL_CONFIG = {
    DEFAULT_SETTINGS,
    SUPPORTED_SITES,
    normalizeHostname,
    getAllSites,
    matchSiteByHostname,
    migrateSettings
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
