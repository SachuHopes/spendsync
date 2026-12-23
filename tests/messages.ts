import type { Kind } from '../src/core/types';
/** SYNTHETIC test messages in the general style of UAE and Indian bank alerts. Not copied from real people. */
export interface Case { sender: string; body: string; want: Partial<{ kind: Kind; amount: number; currency: string; merchant: string; last4: string; bank: string; balance: number }> | 'otp' | 'promotion' | 'declined' | 'personal' | 'statement'; source?: 'sms' | 'email' | 'notification'; subject?: string }
export const CASES: Case[] = [
  { sender: 'EmiratesNBD', body: 'Purchase of AED 1,245.50 with Credit Card ending 4821 at CARREFOUR DUBAI on 12/12/2026 18:22. Avl Cr. Limit is AED 18,200.00.', want: { kind: 'expense', amount: 1245.5, currency: 'AED', merchant: 'Carrefour Dubai', last4: '4821', bank: 'Emirates NBD' } },
  { sender: 'ADCBAlert', body: 'Your salary of AED 16,500.00 has been credited to A/C XX7730 on 01/12/2026. Avl Bal AED 22,310.75.', want: { kind: 'salary', amount: 16500, last4: '7730', balance: 22310.75 } },
  { sender: 'FAB', body: 'AED 300.00 withdrawn from ATM using Debit Card XX1199 on 10/12/2026 09:10. Available balance AED 4,020.10', want: { kind: 'atm', amount: 300, last4: '1199', balance: 4020.1, bank: 'First Abu Dhabi Bank' } },
  { sender: 'DIB', body: 'Dhs. 75.25 debited from account ending 5512 at ENOC STATION on 11-12-2026. Balance: Dhs 1,020.00', want: { kind: 'expense', amount: 75.25, currency: 'AED', last4: '5512', merchant: 'Enoc Station', balance: 1020 } },
  { sender: 'Mashreq', body: 'Refund of AED 220.00 from NOON.COM has been credited to your Credit Card ending 3310 on 09/12/2026.', want: { kind: 'refund', amount: 220, last4: '3310', merchant: 'Noon.com' } },
  { sender: 'EmiratesNBD', body: 'Payment of AED 3,150.00 received for your Credit Card ending 4821 on 04/12/2026. Thank you.', want: { kind: 'card_payment', amount: 3150, last4: '4821' } },
  { sender: 'ADCBAlert', body: 'AED 3,150.00 has been debited from A/C XX7730 on 04/12/2026 towards Credit Card payment. Avl Bal AED 9,000.00.', want: { kind: 'card_payment', amount: 3150, last4: '7730' } },
  { sender: 'EmiratesNBD', body: 'USD 49.99 spent on Credit Card ending 4821 at UDEMY ONLINE on 03/12/2026. Avl Cr. Limit is AED 17,000.00', want: { kind: 'expense', amount: 49.99, currency: 'USD', merchant: 'Udemy Online' } },
  { sender: 'VM-HDFCBK', body: 'Rs.1,23,456.00 credited to a/c XX9034 on 05-Dec-26 by NEFT transfer from AL ANSARI. Avl bal INR 2,12,430.50', want: { kind: 'transfer', amount: 123456, currency: 'INR', last4: '9034', balance: 212430.5, bank: 'HDFC Bank' } },
  { sender: 'AX-ICICIB', body: 'ICICI Bank Acct XX443 debited for Rs 250.00 on 08-Dec-26; SWIGGY credited. UPI:634500112233. Call 18002662 for dispute.', want: { kind: 'expense', amount: 250, currency: 'INR', merchant: 'Swiggy', bank: 'ICICI Bank' } },
  { sender: 'JD-SBIUPI', body: 'Dear UPI user A/C X4411 debited by 90.00 on date 07Dec26 trf to RAMESH STORES Refno 634411223344. If not u? call 1800111109. -SBI', want: { kind: 'transfer', amount: 90, currency: 'INR', merchant: 'Ramesh Stores', last4: '4411' } },
  { sender: 'JD-SBIUPI', body: 'Dear UPI user A/C X4411 debited by Rs 90.00 on date 07Dec26 trf to RAMESH STORES Refno 634411223344. -SBI', want: { kind: 'transfer', amount: 90, currency: 'INR', merchant: 'Ramesh Stores', bank: 'State Bank of India' } },
  { sender: 'AxisBk', body: 'Spent INR 899 on Axis Bank Card no. XX2210 06-Dec-26 20:14:11 IST at MYNTRA. Avl Limit: INR 85,210', want: { kind: 'expense', amount: 899, currency: 'INR', last4: '2210', merchant: 'Myntra' } },
  { sender: 'Tabby', body: 'Your payment of AED 149.75 to Namshi was successful on 20/12/2026.', want: { kind: 'instalment', amount: 149.75, merchant: 'Namshi', bank: 'Tabby' } },
  { sender: 'EmiratesNBD', body: '482913 is your OTP for AED 210.00 at NOON. Do not share it with anyone.', want: 'otp' },
  { sender: 'ADCBAlert', body: 'Your one time password for purchase of AED 99.00 is 551200.', want: 'otp' },
  { sender: 'EmiratesNBD', body: 'Purchase of AED 15.00 with Credit Card ending 4821 at COSTA on 01/12/2026. Never share your OTP or CVV.', want: { kind: 'expense', amount: 15, merchant: 'Costa' } },
  { sender: 'AD-OFFERS', body: 'Get up to 50% off this weekend! Spend AED 200 and win a voucher. T&C apply.', want: 'promotion' },
  { sender: 'EmiratesNBD', body: 'You are pre-approved for a personal loan up to AED 250,000. Apply now!', want: 'promotion' },
  { sender: 'EmiratesNBD', body: 'Transaction of AED 540.00 at JUMBO on card ending 4821 was declined due to insufficient funds.', want: 'declined' },
  { sender: '+971501234567', body: 'Hey, I paid 50 dhs for lunch, you can send me later', want: 'personal' },
  { sender: 'EmiratesNBD', body: 'Your Credit Card ending 4821 statement is ready. Total amount due AED 3,150.00. Minimum due AED 157.50. Payment due date 05/01/2027.', want: 'statement' },
  { source: 'email', sender: 'Amazon.ae <orders@example-amazon.ae>', subject: 'Your Amazon.ae order receipt', body: 'Your order is confirmed.\nSold by: Amazon.ae\nItems AED 210.00\nDelivery AED 10.00\nOrder total: AED 220.00', want: { kind: 'expense', amount: 220, merchant: 'Amazon.ae' } },
  { source: 'notification', sender: 'Wio', body: 'You spent AED 32.00 at Costa Coffee', want: { kind: 'expense', amount: 32, merchant: 'Costa Coffee', bank: 'Wio' } },
];
