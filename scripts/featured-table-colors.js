(function (root, factory) {
  const colors = factory();
  if (typeof module === 'object' && module.exports) module.exports = colors;
  root.FeaturedTableColors = colors;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Stable identities share their text colors between the website and exported image.
  return {
    platform: {
      claude: '#a34d2c',
      'google-ai': '#295fc0',
      codex: '#147257',
      opencode: '#4a5c73',
      'bytedance-ark-agent': '#08788c',
      'bytedance-ark': '#657627',
      zhipu: '#956518',
      'command-code': '#a53c67',
      kimi: '#7444a4',
      minimax: '#ae4249',
      'deepseek-official': '#4c4eb1',
    },
    model: {
      'claude-sonnet-5-5': '#9a4c30',
      'claude-opus-5-5': '#8b4165',
      'gemini-4-neon': '#3863ad',
      'gemini-4-carbon': '#584b9a',
      'gpt-6-1-sol': '#146c59',
      'gpt-6-astra': '#24566c',
      'glm-5-3': '#7b6828',
      'kimi-k3-1-pro': '#7c4fa0',
      'deepseek-v4-1-flash-1017': '#285db5',
      'minimax-m3-1-flash': '#a04457',
      'glm-5-3-flash': '#64762a',
      'gemini-4-hydrogen': '#3d6892',
      'gpt-6-1-terra': '#317a69',
      'kimi-k2-8-preview': '#965076',
    },
  };
});
