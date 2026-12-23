import type { Category, Kind, Rule } from './types';
import { merchantKey } from './text';
const c = (id: string, name: string, color: string): Category => ({ id, name, art: id, color, custom: false });
export const CATEGORIES: Category[] = [
  c('food', 'Food and dining', '#FF7A59'), c('groceries', 'Groceries', '#4DBE88'), c('shopping', 'Shopping', '#9B7BFF'),
  c('transport', 'Transportation', '#F5B83D'), c('fuel', 'Fuel', '#E8683A'), c('rent', 'Rent', '#4FA8E0'),
  c('utilities', 'Utilities', '#FFA03A'), c('fun', 'Entertainment', '#F277B0'), c('health', 'Healthcare', '#F0567A'),
  c('travel', 'Travel', '#36B5C9'), c('education', 'Education', '#6C8CFF'), c('subscriptions', 'Subscriptions', '#B45FE0'),
  c('insurance', 'Insurance', '#2FA59A'), c('loan', 'Loan payments', '#8A7F9E'), c('family', 'Family expenses', '#E58A6B'),
  c('remit', 'International transfers', '#3F7BE0'), c('other', 'Other expenses', '#8FA3AD'), c('income', 'Income', '#2FAE74'),
];
const WORDS: [string, RegExp][] = [
  ['food', /\b(talabat|deliveroo|noon food|zomato|swiggy|eatsure|restaurant|cafe|coffee|starbucks|costa|tim hortons|mcdonald|kfc|burger|pizza|shawarma|karak|bakery|kitchen|dining|biryani|cafeteria|eats)\b/],
  ['groceries', /\b(carrefour|lulu|spinneys|waitrose|choithrams|union coop|nesto|viva|supermarket|hypermarket|grocer\w*|instashop|bigbasket|blinkit|zepto|dmart|reliance fresh|mart|minimart)\b/],
  ['fuel', /\b(adnoc|enoc|eppco|emarat|petrol|fuel|indian ?oil|iocl|bpcl|hpcl|shell)\b/],
  ['transport', /\b(uber|careem|ola|rapido|rta|salik|nol|metro|taxi|parking|parkin|darb|irctc|fastag|bolt|hala)\b/],
  ['subscriptions', /\b(netflix|spotify|youtube|apple|icloud|google one|google storage|prime|disney|osn|shahid|anghami|openai|adobe|microsoft 365|hotstar|starzplay|linkedin|subscription)\b/],
  ['utilities', /\b(dewa|sewa|addc|aadc|fewa|etihad we|du|etisalat|e&|e and|jio|airtel|vi|bescom|tata power|electricity|water|gas|broadband|empower|virgin mobile)\b/],
  ['rent', /\b(rent|ejari|landlord|property management|housing)\b/],
  ['health', /\b(pharmacy|hospital|clinic|medical|aster|life pharmacy|boots|apollo|dental|doctor|labs?|1mg|pharmeasy)\b/],
  ['travel', /\b(emirates air\w*|emirates\.?com|etihad air\w*|flydubai|air arabia|indigo|air india|vistara|booking|airbnb|agoda|makemytrip|hotel|expedia|visa fees|airlines?|cleartrip)\b/],
  ['education', /\b(school|university|college|udemy|coursera|academy|tuition|nursery|institute|byjus)\b/],
  ['insurance', /\b(insurance|takaful|axa|policybazaar|lic|sukoon|daman)\b/],
  ['loan', /\b(loan|emi|mortgage|finance house)\b/],
  ['remit', /\b(western union|al ansari|lulu exchange|remit\w*|wise|moneygram|exchange house|taptap|al fardan|remittance|instarem)\b/],
  ['fun', /\b(vox|reel|cinemas?|novo|bookmyshow|pvr|steam|playstation|global village|theme park|dubai parks|ticket\w*|gaming)\b/],
  ['shopping', /\b(amazon|noon|namshi|shein|ikea|zara|h&m|h m|max fashion|centrepoint|sharaf dg|jumbo|flipkart|myntra|ajio|decathlon|mall|home centre|tabby|tamara|ace|nykaa)\b/],
];
export interface Guess { category: string; confidence: number; by: 'you' | 'rule' | 'words' | 'none' }
/** Order: the user's own rules, then known merchants, then Other with low confidence. */
export function categorise(merchant: string, kind: Kind, rules: Rule[]): Guess {
  const k = merchantKey(merchant);
  if (kind === 'income' || kind === 'salary') return { category: 'income', confidence: 0.95, by: 'rule' };
  const own = rules.filter(r => r.match && (' ' + k + ' ').includes(' ' + r.match + ' ')).sort((a, b) => b.match.length - a.match.length)[0];
  if (own) return { category: own.category, confidence: 0.98, by: 'you' };
  const raw = merchant.toLowerCase();
  for (const [cat, r] of WORDS) if (r.test(k) || r.test(raw)) return { category: cat, confidence: 0.85, by: 'words' };
  if (kind === 'instalment') return { category: 'shopping', confidence: 0.7, by: 'rule' };
  return { category: 'other', confidence: kind === 'expense' ? 0.3 : 0.7, by: 'none' };
}
