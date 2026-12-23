/** Shared domain types. Nothing in src/core may import React Native, so it can be tested in Node. */
export type Source = 'sms' | 'email' | 'notification' | 'manual';
export type Kind =
  | 'expense' | 'income' | 'salary' | 'refund' | 'transfer'
  | 'card_payment' | 'atm' | 'instalment';
export type AccountType = 'bank' | 'credit' | 'debit' | 'wallet' | 'cash' | 'instalment';

/** An untrusted message from outside. `body` is only ever matched against patterns, never run or stored. */
export interface RawMessage { source: Source; sender: string; body: string; receivedAt: number; subject?: string }

export interface Extracted {
  kind: Kind; direction: 'out' | 'in';
  amountMinor: number; currency: string;
  merchant: string; bank: string;
  last4?: string; accountType?: AccountType;
  balanceMinor?: number; limitMinor?: number; balanceCurrency?: string;
  at: number; hasTime: boolean;
  ref?: string; confidence: number;
  /** Destination country, when a transfer message names one. */
  country?: string;
}
export interface Statement {
  bank: string; last4?: string; currency: string; outstandingMinor: number; minDueMinor?: number; dueAt?: number;
}
export type ParseResult =
  | { type: 'transaction'; data: Extracted }
  | { type: 'statement'; data: Statement }
  | { type: 'ignored'; reason: 'otp' | 'promotion' | 'declined' | 'personal' | 'unreadable' };

export interface Evidence { source: Source; key: string; at: number }
export interface Transaction {
  id: string; kind: Kind; direction: 'out' | 'in';
  amountMinor: number; currency: string;
  /** Value in the primary currency at the transaction date. Null until a dated rate is known. */
  baseMinor: number | null; rate: number | null;
  merchant: string; category: string; accountId: string | null;
  at: number; hasTime: boolean; ref: string | null;
  confidence: number; review: string | null;
  /** Transfer partner, or the original purchase for a refund. */
  linkedId: string | null;
  evidence: Evidence[]; note: string; edited: boolean; sample: boolean;
}
export interface Account {
  id: string; name: string; bank: string; type: AccountType; last4: string | null; currency: string;
  balanceMinor: number | null; balanceAt: number | null;
  limitMinor: number | null; outstandingMinor: number | null; minDueMinor: number | null;
  statementDay: number | null; dueAt: number | null; sample: boolean;
}
export interface Category { id: string; name: string; art: string; color: string; custom: boolean }
/** `match` is a normalised merchant fragment. Learned rules come from the user's corrections. */
export interface Rule { id: string; match: string; category: string; learned: boolean }
export interface Budget { id: string; category: string | null; limitMinor: number }
export interface Goal { id: string; name: string; art: string; targetMinor: number; savedMinor: number; by: number | null }
export interface Bill { id: string; name: string; amountMinor: number; currency: string; dueAt: number; every: 'once' | 'week' | 'month' | 'year'; category: string; paid: boolean; sample: boolean }
export interface Alert { id: string; at: number; title: string; body: string; kind: 'budget' | 'bill' | 'review' | 'sync'; read: boolean }
export interface FxRate { id: string; rate: number }
export interface Seen { id: string; at: number }

export interface State {
  transactions: Transaction[]; accounts: Account[]; categories: Category[]; rules: Rule[];
  budgets: Budget[]; goals: Goal[]; bills: Bill[]; alerts: Alert[]; fx: FxRate[]; seen: Seen[];
}
