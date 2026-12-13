// Leumi's mortgages screen → each mortgage in plain fields; payments left to its end
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMortgageAnswer, paymentsLeftM } from '../src/mortgage.js';

const m1 = { mortgageKey: '1', mortgageKeyFormatted: '10-1-01-57', dayOfPayment: 15, clearingBalance: 252388.52, clearingCommission: 0, interestBalance: 611.96,
  arrearsTotalAmount: 0, interestPredicted: 3.55, interestForCompare: 3.55, mortgageAmount: 1147500, bookingDate: '29.04.19', mortgagePurpose: 'לווה פרטי-מגורים', lastPaymentAmount: 3208.81, mortgageEndDate: '15.05.34' };
const b1 = { operationalCommission: 60, clearingBalance: 252388.52, validityDate: '2026-12-10T00:00:00', fundBalance: 251776.56, linkageEstimatedBalance: 0 };
const m2 = { mortgageKey: '2', mortgageKeyFormatted: '10-2-01-67', dayOfPayment: 15, clearingBalance: 615214.99, clearingCommission: 337.08, interestBalance: 1818.81,
  interestPredicted: 4.86, mortgageAmount: 634511.37, bookingDate: '10.12.25', lastPaymentAmount: 4244.73, mortgageEndDate: '15.12.43' };
const b2 = { clearingBalance: 615214.99, validityDate: '2026-12-10T00:00:00', fundBalance: 613059.1 };

test('mortgages: balance objects nested or alongside; totals and the average rate by what is left', () => {
  for (const body of [{ list: [{ ...m1, balance: b1 }, { ...m2, balance: b2 }] }, { mortgages: [m1, m2], balances: [b1, b2] }]) {
    const d = readMortgageAnswer(body);
    assert.equal(d.mortgages.length, 2);
    assert.equal(d.total, 867603.51);
    assert.equal(d.monthly, 7453.54);
    assert.equal(d.rate, 4.48);
    assert.deepEqual([d.mortgages[0].principal, d.mortgages[0].end, d.mortgages[0].date, d.mortgages[1].fee], [251776.56, '2034-05-15', '2019-04-29', 337.08]);
    assert.deepEqual(d.mortgages[0].tracks, []);
  }
});

test('payments left: from the next payment to the last one', () => {
  const t = new Date('2026-12-13T10:00:00Z');
  assert.equal(paymentsLeftM({ end: '2034-05-15', day: 15 }, t), 90); // Dec 2026 … May 2034
  assert.equal(paymentsLeftM({ end: '2034-05-15', day: 15 }, new Date('2026-12-20T10:00:00Z')), 89);
});

test('tracks: the bank\'s words or the rate formula; closed tracks (refinanced) last', async () => {
  const { readTracks } = await import('../src/mortgage.js');
  const t = readTracks({ MortgageDetails: { loansItems: [
    { loanId: '01', annualInterestPercent: 4.25, clearingTableDescription: 'שפיצר', loanCreditDate: '29.04.19', calculateEndDate: '10.12.25', clearingBalance: 0, fundBalance: 0,
      loanAmount: 382000, originalEndDate: '15.05.49', annualOriginalInterestPercent: 1.25, anchorSpreadRate: 'פריים - % 0.50', calculatedAnnualInterest: '4.25% (פריים - % 0.50)',
      interestType: 'VARIABLE', loanTypeDesc: 'פרטית', mortgageDisclaimer: 'הנתונים הנ"ל אינם סופיים', paymentItems: [{ paymentDate: '11.2026', paymentAmount: 3208.81 }] },
    { loanId: '02', annualInterestPercent: 5.47, anchorSpreadRate: 'עוגן + % 4.00', interestType: 'VARIABLE', frequencyOfInterestChange: '60 חודשים', clearingBalance: 0, fundBalance: 0 },
    { loanId: '03', annualInterestPercent: 3.5, interestType: 'FIXED', interestTypeDesc: 'ריבית קבועה לא צמודה', clearingBalance: 120000, fundBalance: 119500, lastPaymentAmount: 1500, calculateEndDate: '15.05.34' },
  ] } });
  assert.deepEqual(t.map((x) => [x.id, x.name, x.open]), [['03', 'ריבית קבועה לא צמודה', true], ['01', 'ריבית פריים', false], ['02', 'עוגן משתנה כל 5 שנים', false]]);
  assert.equal(t[1].payment, 3208.81);
  assert.equal(t[0].end, '2034-05-15');
});
