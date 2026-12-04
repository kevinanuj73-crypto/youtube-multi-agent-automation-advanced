import { config } from '../config.js';

export function llmAvailable() {
  return Boolean(config.ai.baseUrl && config.ai.apiKey && config.ai.model);
}
export async function generateJson({ system, user, temperature = 0.4 }) {
  if (!llmAvailable()) return { configured: false, message: 'LLM provider not configured; returning structured non-LLM workflow output.' };
  const response = await fetch(`${config.ai.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${config.ai.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.ai.model, temperature,
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
    }),
    signal: AbortSignal.timeout(90000)
  });
  if (!response.ok) throw new Error(`LLM provider error ${response.status}: ${(await response.text()).slice(0, 1000)}`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('LLM provider returned no message content');
  try { return JSON.parse(content); }
  catch { throw new Error('LLM response was not valid JSON. Retry with a JSON-capable model or adapter.'); }
}
