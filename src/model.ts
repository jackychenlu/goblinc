/**
 * The optional way: ask Claude with the visitor's own API key, straight from their browser.
 * The key is an argument and nothing else. It is never stored, logged, put in a link or exported.
 */
import type { Lang } from './leaves';
import { readMonster, type Monster } from './monster';
import { prompt } from './prompt';

export interface ModelChoice { id: string; name: string }
type Fetch = typeof globalThis.fetch;

async function client(key: string, fetch?: Fetch) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // The browser flag warns site owners not to ship their own key. Here every visitor brings theirs.
  // No automatic retries, so one press is one request on their bill.
  return { Anthropic, api: new Anthropic({ apiKey: key.trim(), baseURL: 'https://api.anthropic.com', dangerouslyAllowBrowser: true, maxRetries: 0, timeout: 120_000, ...(fetch ? { fetch } : {}) }) };
}

/** Asks which models this key can use, so no model name has to be kept up to date here. Free of charge. */
export async function listModels(key: string, fetch?: Fetch): Promise<ModelChoice[]> {
  const { Anthropic, api } = await client(key, fetch);
  try {
    const page = await api.models.list({ limit: 50 });
    return page.data.map((m) => ({ id: m.id, name: m.display_name }));
  } catch (e) { throw plain(e, Anthropic); }
}

export async function askModel(key: string, model: string, sentence: string, lang: Lang, fetch?: Fetch): Promise<Monster> {
  const { Anthropic, api } = await client(key, fetch);
  let answer;
  try {
    answer = await api.messages.create({ model, max_tokens: 16000, messages: [{ role: 'user', content: prompt(sentence, lang) }] });
  } catch (e) { throw plain(e, Anthropic); }
  if (answer.stop_reason === 'refusal') throw new Error('The model declined to answer.');
  if (answer.stop_reason === 'max_tokens') throw new Error('The answer was cut off before it was complete.');
  return readMonster(answer.content.map((b) => (b.type === 'text' ? b.text : '')).join(''));
}

/** Short errors of our own, because an SDK error can carry request details. */
function plain(e: unknown, A: typeof import('@anthropic-ai/sdk').default): Error {
  if (e instanceof A.AuthenticationError) return new Error('That key was not accepted.');
  if (e instanceof A.PermissionDeniedError) return new Error('That key is not allowed to do this.');
  if (e instanceof A.RateLimitError) return new Error('Too many requests, or no credit left. Try again later.');
  if (e instanceof A.APIConnectionError) return new Error('Could not reach the API from this page.');
  if (e instanceof A.APIError) return new Error(`The API answered with error ${e.status ?? 'unknown'}.`);
  return new Error('Something went wrong while asking the model.');
}
