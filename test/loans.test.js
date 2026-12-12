// Bank loans: the loans screen's answer, and which loan (and part of it) a current-account line is
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loanLine, readLoansAnswer, paymentsLeft } from '../src/loans.js';

test('principal and interest lines of one loan share its number; the loan money coming in is not a payment', () => {
  const raw = (sn, textCode, en) => ({ referenceCatenatedNumber: sn, textCode, englishActionDesc: en });
  assert.deepEqual(loanLine({ description: 'הו"ק הלואה קרן', charged_amount: -1986.95, raw: raw(42, 169, 'SO LOAN/PRNCPL') }), { sn: '42', part: 'principal' });
  assert.deepEqual(loanLine({ description: "הו\"ק הלו' רבית", charged_amount: -458.8, raw: raw(42, 170, 'SO LOAN/INT.') }), { sn: '42', part: 'interest' });
  assert.deepEqual(loanLine({ description: 'הלואה קרן/כללי', charged_amount: 40000, raw: raw(45, 165, 'LOAN/PRIN/GEN') }), { sn: '45', part: 'loan_in' });
  assert.equal(loanLine({ description: 'שופרסל', charged_amount: -50, raw: { referenceCatenatedNumber: 3, textCode: 803 } }), null);
});

test('the loans screen: each loan in plain fields, payments left to its end', () => {
  const d = readLoansAnswer({ head: { israeliCurrencyLoansBalanceTotalAmount: 120000, allLoansAndGuaranteesBalanceTotalAmount: 120000 }, list: [
    { loanSN: 7, principalAmount: 30000, loanBalanceAmount: 29000, interestRate: 0, valueDate: '2026-11-17', loanEndDate: '2030-03-02', nextPaymentDate: '2027-01-02', nextPaymentAmount: 1000, creditTypeDescription: 'הלוואה ללא ריבית' },
    { loanSN: 8, principalAmount: 100000, loanBalanceAmount: 91000, interestRate: 5.5, loanEndDate: '2030-09-02', nextPaymentDate: '2027-01-02', nextPaymentAmount: 2400, creditTypeDescription: '' }] });
  assert.equal(d.total, 120000);
  assert.deepEqual(d.loans.map((l) => [l.sn, l.name, l.rate, l.balance]), [['7', 'הלוואה ללא ריבית', 0, 29000], ['8', 'הלוואה 8', 5.5, 91000]]);
  assert.equal(paymentsLeft(d.loans[0]), 39);
  assert.equal(paymentsLeft(d.loans[1]), 45);
});
