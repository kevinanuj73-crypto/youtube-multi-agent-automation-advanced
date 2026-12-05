import { config } from '../src/config.js';
const warnings=[];
if(!config.apiKey) warnings.push('API_KEY missing: protected API/MCP will reject requests.');
if(!config.youtube.apiKey) warnings.push('YOUTUBE_API_KEY missing: public trend research disabled.');
if(!config.ai.baseUrl||!config.ai.apiKey||!config.ai.model) warnings.push('LLM not configured: brief generator returns a research checklist only.');
if(!config.google.clientId||!config.google.clientSecret||!config.google.redirectUri) warnings.push('Google OAuth not configured: private analytics/comments/upload unavailable.');
for(const w of warnings) console.warn('WARN:',w);
console.log('Configuration check completed.');
