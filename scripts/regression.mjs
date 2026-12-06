// בדיקות רגרסיה לחישוב: node scripts/regression.mjs
import assert from 'node:assert/strict';
import { calcAll, calcRecoveryDays, RECOVERY_DAY_RATE } from '../lib/calcAll.js';
import { CONTRACTS, CONTRACT_ENTITLEMENTS } from '../lib/contracts.js';

const base = (c, g, o = {}) => ({
  overtimeHours: 0, carType: 'none', childrenAges: [], gender: 'male', hasDegree: false, partnerWorks: true,
  miluimDays: 0, insuranceCost: 0, vehicleRegFee: 0, travelAllowance: 323, companyCar: false, companyCarGroup: 3,
  oncallCount: 0, premiumHours: 0, premiumPct: 0, recoveryYears: 3,
  includeInsuranceRefund: true, includeStudyFund: true, includePension: true, includeRecovery: true,
  includeClothing: true, includeGifts: true, inclMaonot: true, inclCibus: true, inclPhone: true,
  gradeHourlyRate: g.salary / 173.33, hasOvertimeEntitlement: CONTRACT_ENTITLEMENTS[c.id ?? '']?.overtime !== false,
  localityGroupData: null, mealAllowance: 0, carEcoType: 'none', ashalDays: 0, gemelEmployeePct: 0.05, unionMember: true, ...o,
});
const c551 = CONTRACTS['551']; const g551 = c551.grades[Math.floor(c551.grades.length / 3)];
const run = (o) => calcAll(g551.salary, c551, base(c551, g551, o));

// 1. אין אש"ל בחוזה בלי שעות נוספות
assert.equal(run({ ashalDays: 10, hasOvertimeEntitlement: false }).ashalPay, 0);
assert.ok(run({ ashalDays: 10 }).ashalPay > 0);
// 2. הבראה 2026
assert.equal(RECOVERY_DAY_RATE, 511.6);
assert.ok(Math.abs(run({ recoveryYears: 5 }).recoveryPay - 7 * 511.6 / 12) < 1e-9);
// 3. גילום: נטו הרכב נשאר בידי העובד (ההפרש בנטו = נטו רכב + ברוטו קבוע אחרי ניכויים, ולכן לפחות נטו הרכב פחות גמל)
const noCar = run(); const car = run({ carType: 'level3' });
assert.ok(car.carGrossUp > car.carNet && car.carGrossUpTax > 0);
assert.ok(car.netSalary - noCar.netSalary > car.carNet * 0.9 - car.gemelDed);
// 4. פנסיה ופיצויים על שע"נ וכוננויות; קה"ש על בסיס בלבד
const ot = run({ overtimeHours: 20, oncallCount: 4 });
assert.ok(ot.pensionableSalary > g551.salary && ot.studyFundBase === g551.salary);
assert.ok(Math.abs(ot.severanceEmployer - ot.pensionableSalary * 0.06) < 1e-9);
// 5. גמל על החזרי הוצאות
assert.ok(Math.abs(run().gemelDed - 323 * 0.05) < 1e-9);
assert.ok(Math.abs(run({ gemelEmployeePct: 0.07 }).gemelDed - 323 * 0.07) < 1e-9);
// 6. דמי חבר באחוזים, עם תקרה, וחבר/לא חבר
const hi = run({ overtimeHours: 60 });
assert.ok(Math.abs(run().unionFee - Math.min(run().totalGross, 23407) * 0.009) < 1e-9);
assert.ok(run({ unionMember: false }).unionFee < run().unionFee);
// 9. זקיפות
assert.equal(run().benefitsImputation, 600 + 50 + 65);
assert.equal(run({ inclCibus: false, includeGifts: false, inclPhone: false }).benefitsImputation, 0);
// 12. שי לחג 50 בחודש
assert.equal(run().gifts, 50);
// 13. אגרת רדיו מופחתת מההחזר
assert.ok(Math.abs(run({ carType: 'level3', vehicleRegFee: 1000 }).regFeeRefundMonthly - (1000 - 135) / 12) < 1e-9);
// 14. זיכוי חיסכון לא עולה על 35% מ-679
assert.ok(run().savingsCredit <= 0.35 * 679 + 1e-9);
// הבראה ימים
assert.equal(calcRecoveryDays(5), 7);
// אין ערכים לא-מספריים בתוצאה, בכל החוזים
for (const [id, c] of Object.entries(CONTRACTS)) for (const g of [c.grades[0], c.grades.at(-1)]) {
  const r = calcAll(g.salary, c, base({ id }, g, { carType: 'level2', overtimeHours: 10, ashalDays: 5, mealAllowance: g.mealAllowance || 0,
    hasOvertimeEntitlement: CONTRACT_ENTITLEMENTS[id]?.overtime !== false }));
  for (const [k, v] of Object.entries(r)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${id}/${g.id}.${k}`);
  assert.ok(r.netSalary > 0 || g.salary === 0, `${id}/${g.id} net`);
}
console.log('regression: OK');
