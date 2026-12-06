// © 2025 Yehuda Saadia — All Rights Reserved. Unauthorized copying or distribution prohibited.
// SERVER ONLY — never import this file from any "use client" component

import { CAR_PACKAGES } from './contracts.js';

export const MONTHLY_HOURS = 173.33;
// שיעור יומי הבראה במגזר הציבורי 2026 — חוזר הממונה על השכר (בתוקף מ-1.6.2026)
export const RECOVERY_DAY_RATE = 511.6;
// הפרשת מעסיק לפיצויים בחוזים (ניתן לעקוף בחוזה ספציפי באמצעות contract.severanceEmployer)
export const SEVERANCE_RATE = 0.06;
// דמי חבר בארגון עובדים — שיעור מרבי מהברוטו עד תקרת שכר (תקרה בתוקף מ-1.1.2026)
export const UNION_FEE_PCT = 0.009; // דמי חבר 0.9% (דמי טיפול ארגוני למי שאינו חבר: 0.75%)
// דמי טיפול ארגוני למי שאינו חבר בארגון
export const UNION_FEE_PCT_NON_MEMBER = 0.0075;
export const UNION_FEE_CEILING = 23407;
// דמי ועד עובדים — שיעור מהברוטו. TODO: להשלים שיעור (לא אותר במקור פומבי). 0 = לא מנוכה.
export const WORKS_COMMITTEE_PCT = 0;
// חלק תשלום תאגיד השידור באגרת הרכב (₪ לשנה) — אין עליו החזר (אגרת רדיו).
export const BROADCAST_FEE_ANNUAL = 135;
// קופת גמל על החזרי הוצאות: 5% מעסיק, 5%–7% עובד (לבחירת העובד)
export const GEMEL_EMPLOYER_PCT = 0.05;
// זיכוי חיסכון — סעיף 45א: 35% מהפקדת עובד, עד הפקדה של 7% מ-9,700 ₪ = 679 ₪ בחודש
export const SAVINGS_CREDIT_RATE = 0.35;
export const SAVINGS_CREDIT_MAX_MONTHLY_DEPOSIT = 679;
// שי לחגים — המדינה משלמת 600 ₪ לשנה
export const HOLIDAY_GIFT_MONTHLY = 600 / 12;
// זקיפה למס: מחצית משווי הסלולר
export const PHONE_TAXABLE_SHARE = 0.5;

export function calcMiluimPoints(days) {
  if (days < 30) return 0;
  if (days < 40) return 0.5;
  if (days < 50) return 0.75;
  const addPts = Math.floor((days - 50) / 5) * 0.25;
  return Math.min(1.0 + addPts, 4.0);
}

// מחשב מס הכנסה חודשי לפי מדרגות 2026 (מוצע) — מדרגת 20% הורחבה עד 19,000 ₪
export function calcIncomeTax(monthly) {
  const brackets = [
    { up: 7010,      rate: 0.10 },
    { up: 10060,     rate: 0.14 },
    { up: 19000,     rate: 0.20 }, // הורחב מ-16,680 → 19,000 (הצעת תקציב 2026)
    { up: 25100,     rate: 0.31 },
    { up: 46690,     rate: 0.35 },
    { up: 60317,     rate: 0.47 },
    { up: Infinity,  rate: 0.50 },
  ];
  let tax = 0, prev = 0;
  for (const b of brackets) {
    if (monthly <= prev) break;
    tax += (Math.min(monthly, b.up) - prev) * b.rate;
    prev = b.up;
  }
  return tax;
}

// ביטוח לאומי + בריאות 2025
export function calcSocialSecurity(gross) {
  const minWage = 7878;
  if (gross <= minWage) return gross * 0.0395;
  return (minWage * 0.0395) + ((gross - minWage) * 0.12);
}

export function calcRecoveryDays(years) {
  if (years < 1)  return 5;
  if (years < 2)  return 5;
  if (years < 4)  return 6;
  if (years < 11) return 7;
  if (years < 16) return 8;
  if (years < 20) return 9;
  return 12;
}

// הנחות שווי שימוש ברכב לפי סוג דלק (תמריץ ירוק)
const CAR_ECO_DISCOUNT = { hybrid: 580, electric: 1380, none: 0 };


export function calcAll(baseSalary, contract, params) {
  const {
    overtimeHours, carType, childrenAges,
    gender, hasDegree, partnerWorks, miluimDays, insuranceCost,
    vehicleRegFee, travelAllowance,
    companyCar, companyCarGroup,
    oncallCount, premiumHours, premiumPct,
    recoveryYears,
    includeInsuranceRefund, includeStudyFund, includePension,
    includeRecovery, includeClothing, includeGifts,
    inclMaonot,
    hasOvertimeEntitlement,
    inclCibus, inclPhone,
    localityGroupData,
    mealAllowance,
    carEcoType,
    ashalDays,
    gemelEmployeePct,
    unionMember,
  } = params;

  const cp = CAR_PACKAGES[carType] || CAR_PACKAGES['none'];
  const hourlyRate = baseSalary / MONTHLY_HOURS;
  const ot125h = (overtimeHours || 0) * (2 / 3);
  const ot150h = (overtimeHours || 0) * (1 / 3);
  const overtimePay = (hourlyRate * 1.25 * ot125h) + (hourlyRate * 1.50 * ot150h);
  const travelPay = travelAllowance || 323;

  const COMPANY_CAR_IMPUTATION = { 3: 4390, 4: 5260, 5: 7280 };
  const carEcoDiscount = CAR_ECO_DISCOUNT[carEcoType] || 0;
  const companyCarImputation = companyCar ? (COMPANY_CAR_IMPUTATION[companyCarGroup] || 0) : 0;
  // שווי שימוש נטו לאחר הנחת תמריץ ירוק — ממוסה אך לא חלק מהברוטו
  const companyCarImputationNet = Math.max(0, companyCarImputation - carEcoDiscount);

  // בכירים (noTravel) אינם זכאים לקצובת נסיעה — הם מקבלים רכב
  const effectiveTravelPay = (companyCar || contract.noTravel) ? 0 : travelPay;

  const gradeHourlyRate = params.gradeHourlyRate || (baseSalary / MONTHLY_HOURS);
  const oncallPay = (oncallCount || 0) * 5.33 * gradeHourlyRate;
  const premiumPay = (premiumHours || 0) * ((premiumPct || 0) / 100) * gradeHourlyRate;

  // מעונות: 330₪ לכל ילד עד גיל 4 (עד 2 ילדים)
  const childrenUnder5Count = childrenAges && childrenAges.length > 0
    ? childrenAges.filter(e => e.age <= 4).reduce((s, e) => s + (e.count || 1), 0)
    : 0;
  const maonotPay = (inclMaonot !== false && childrenUnder5Count > 0)
    ? (Math.min(childrenUnder5Count, 2) * 330)
    : 0;

  // ── החזר הוצאות רכב שירות (תקן רכב) ──
  // 0700 קבועות ברוטו: ממוסה | 0750 קבועות נטו + משתנות: משולמות כ"נטו" — בפועל ממוסות ומגולמות
  const carGrossFixed   = (cp.isCar && !companyCar) ? (cp.grossFixed   || 0) : 0;
  const carNetFixed     = (cp.isCar && !companyCar) ? (cp.netFixed     || 0) : 0;
  const carNetVariable  = (cp.isCar && !companyCar) ? (cp.netVariable  || 0) : 0;
  const carNet = carNetFixed + carNetVariable; // הסכום נטו שהעובד אמור לקבל לידיו
  const carGross = effectiveTravelPay + carGrossFixed;

  // ── הפרשות סוציאליות: בסיסים ──
  const sevRate = contract.severanceEmployer ?? SEVERANCE_RATE;
  // שכר קובע לפנסיה ולפיצויים = שכר בסיס + רכיבי עבודה נוספת (שעות נוספות וכוננויות)
  const pensionableSalary = baseSalary + overtimePay + oncallPay;
  // קרן השתלמות — על שכר הבסיס בלבד (לא על עבודה נוספת)
  const studyFundBase = baseSalary;

  const pensionDed = pensionableSalary * contract.pensionEmployee;
  const studyFundDed = studyFundBase * contract.studyFundEmployee;
  const pensionEmployer = pensionableSalary * contract.pensionEmployer;
  const studyFundEmployer = studyFundBase * contract.studyFundEmployer;
  const severanceEmployer = pensionableSalary * sevRate;

  // ── גמל על החזרי הוצאות (אש"ל, קצובת נסיעה, תקן רכב — למעט הגילומים) ──
  const gemelRate = Math.min(0.07, Math.max(0.05, Number(gemelEmployeePct) || 0.05));
  // החלק שמשולם בפועל בתלוש החודשי (נכנס ללחישת הנטו)
  const gemelBaseNet = effectiveTravelPay + carGrossFixed + carNet;
  const gemelDed = gemelBaseNet * gemelRate;
  const gemelEmployer = gemelBaseNet * GEMEL_EMPLOYER_PCT;

  // ── זיכוי חיסכון (סעיף 45א): 35% מהפקדות העובד, עד תקרת הפקדה חודשית ──
  const savingsCreditRaw = SAVINGS_CREDIT_RATE *
    Math.min(pensionDed + gemelDed, SAVINGS_CREDIT_MAX_MONTHLY_DEPOSIT);

  // ── נקודות זיכוי ──
  const CHILD_POINTS = (age, isMother) => {
    if (age === 0) return 2.5;
    if (age <= 2) return 4.5;
    if (age === 3) return 3.5;
    if (age <= 5) return 2.5;
    if (age <= 17) return isMother ? 2 : 1;
    if (age === 18) return isMother ? 0.5 : 0;
    return 0;
  };
  const isMother = gender === 'female';
  let points = isMother ? 2.75 : 2.25;
  if (hasDegree) points += 1;
  if (childrenAges && childrenAges.length > 0) {
    childrenAges.forEach(({ age, count }) => {
      points += CHILD_POINTS(age, isMother) * (count || 1);
    });
  }
  const miluimPoints = calcMiluimPoints(miluimDays || 0);
  points += miluimPoints;
  const taxCreditValue = points * 250; // נקודת זיכוי 2025 — 250 ₪/חודש

  const localityBenefitFn = (x) => localityGroupData
    ? Math.min(Math.min(x, localityGroupData.monthlyCeiling) * localityGroupData.rate, localityGroupData.maxMonthlyBenefit)
    : 0;

  // ── הטבות בעין הממוסות (זקיפה): ארוחות, שי לחג, מחצית משווי הסלולר ──
  const cibus = 30 * 20; // 30 ₪ × 20 ימי עבודה
  const phone = 130;
  const gifts = HOLIDAY_GIFT_MONTHLY;
  const mealImputation = inclCibus ? cibus : 0;
  const giftImputation = includeGifts ? gifts : 0;
  const phoneImputation = inclPhone ? phone * PHONE_TAXABLE_SHARE : 0;
  const benefitsImputation = mealImputation + giftImputation + phoneImputation;

  // ── דמי ארגון: דמי חבר (% עד תקרה) + דמי ועד (%) ──
  const unionPct = unionMember === false ? UNION_FEE_PCT_NON_MEMBER : UNION_FEE_PCT;
  const unionFn = (gross) =>
    Math.min(gross, UNION_FEE_CEILING) * unionPct + gross * WORKS_COMMITTEE_PCT;

  // ── גילום תקן הרכב (נטו): מוצאים סכום ברוטו G שלאחר מס, ב"ל ודמי ארגון נשאר carNet ──
  // ברוטו ללא הגילום:
  const grossBeforeGrossUp = baseSalary + overtimePay + carGross + maonotPay + oncallPay + premiumPay;
  const taxableBeforeGrossUp = grossBeforeGrossUp + companyCarImputationNet + benefitsImputation;
  const taxFn = (x) => Math.max(0, calcIncomeTax(x) - taxCreditValue - localityBenefitFn(x) - savingsCreditRaw);

  let carGrossUp = 0; // הסכום הברוטו המגולם (כולל ה-carNet עצמו)
  if (carNet > 0) {
    const d0 = taxFn(taxableBeforeGrossUp) + calcSocialSecurity(taxableBeforeGrossUp) + unionFn(grossBeforeGrossUp);
    const netOf = (g) => g - (
      taxFn(taxableBeforeGrossUp + g) + calcSocialSecurity(taxableBeforeGrossUp + g) + unionFn(grossBeforeGrossUp + g) - d0
    );
    let lo = carNet, hi = carNet * 4 + 1;
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      if (netOf(mid) < carNet) lo = mid; else hi = mid;
    }
    carGrossUp = (lo + hi) / 2;
  }
  const carGrossUpTax = carGrossUp - carNet; // המס שהמעסיק "מגלם" (ממומן על ידו)

  // totalGross = ברוטו שכר (כולל תקן רכב מגולם; ללא שווי שימוש ברכב וללא הטבות בעין)
  const totalGross = grossBeforeGrossUp + carGrossUp;
  // taxableGross = הבסיס לחישוב מס הכנסה וביטוח לאומי (כולל שווי שימוש והטבות בעין ממוסות)
  const taxableGross = totalGross + companyCarImputationNet + benefitsImputation;

  const grossTaxBeforeCredits = calcIncomeTax(taxableGross);
  const localityBenefit = localityBenefitFn(taxableGross);
  const taxAfterPointsAndLocality = Math.max(0, grossTaxBeforeCredits - taxCreditValue - localityBenefit);
  const savingsCredit = Math.min(savingsCreditRaw, taxAfterPointsAndLocality);
  const incomeTax = Math.max(0, taxAfterPointsAndLocality - savingsCredit);
  const socialSecurity = calcSocialSecurity(taxableGross);

  const unionFee = Math.min(totalGross, UNION_FEE_CEILING) * unionPct;
  const committeeDues = totalGross * WORKS_COMMITTEE_PCT;
  const unionDues = unionFee + committeeDues;

  const totalDeductions = incomeTax + socialSecurity + pensionDed + studyFundDed + gemelDed + unionDues;
  // netSalary = ברוטו (כולל תקן רכב מגולם) בניכוי הניכויים. בנטו התקן זהה לשווי הנטו שהוגדר.
  const netSalary = totalGross - totalDeductions;

  // ── הבראה: הפרשות כמו על שכר הבסיס (פנסיה, פיצויים, קה"ש) ──
  const recoveryDays = calcRecoveryDays(recoveryYears || 0);
  const recoveryPay = (recoveryDays * RECOVERY_DAY_RATE) / 12;
  const recoveryOn = includeRecovery ? recoveryPay : 0;
  const recoveryPensionEmployer = recoveryOn * contract.pensionEmployer;
  const recoveryStudyFundEmployer = recoveryOn * contract.studyFundEmployer;
  const recoverySeverance = recoveryOn * sevRate;
  const recoveryEmployeeDed = recoveryOn * (contract.pensionEmployee + contract.studyFundEmployee);

  // ── ביגוד: כמו החזר הוצאות (גמל) + קרן השתלמות ──
  const clothing = 206;
  const clothingOn = includeClothing ? clothing : 0;
  const clothingStudyFundEmployer = clothingOn * contract.studyFundEmployer;
  const clothingStudyFundEmployee = clothingOn * contract.studyFundEmployee;

  // ── החזרי ביטוח ואגרה (תקן רכב) ──
  const insuranceRefundMonthly = (cp.isCar && !companyCar) ? Math.min(insuranceCost || 0, 7000) / 12 : 0;
  // משווי האגרה מורידים את חלק תאגיד השידור (אין בגינו החזר), ואז מחילים את התקרה
  const regFeeRefundMonthly = (cp.isCar && !companyCar)
    ? Math.min(Math.max((vehicleRegFee || 0) - BROADCAST_FEE_ANNUAL, 0), 2326) / 12
    : 0;

  // אש"ל: 21.1 ₪ ליום עבודה מעל 10 שעות — פטור ממס. בחוזים ללא שעות נוספות אין כלכלה בש"נ.
  const ashalPay = (hasOvertimeEntitlement !== false) ? (ashalDays || 0) * 21.1 : 0;

  // ── גמל על הטבות/החזרים שאינם בתלוש החודשי של הנטו (אש"ל, ביטוח/אגרה, ביגוד) ──
  const insuranceOn = includeInsuranceRefund ? insuranceRefundMonthly + regFeeRefundMonthly : 0;
  const benefitGemelBase = ashalPay + insuranceOn + clothingOn;
  const benefitGemelEmployer = benefitGemelBase * GEMEL_EMPLOYER_PCT;
  const benefitGemelEmployee = benefitGemelBase * gemelRate;
  // ניכויי עובד על הטבות אלה (מופחתים מהשווי הכלכלי, כי הם אינם חלק מהנטו)
  const benefitEmployeeDed = recoveryEmployeeDed + clothingStudyFundEmployee + benefitGemelEmployee;

  // הפרשות מעסיק נוספות (גמל על החזרים + הפרשות על הבראה וביגוד) — לעלות המעסיק
  const otherEmployerContrib = gemelEmployer + benefitGemelEmployer
    + recoveryPensionEmployer + recoveryStudyFundEmployer + recoverySeverance
    + clothingStudyFundEmployer;

  let totalEconomicValue = netSalary;
  if (companyCarImputationNet > 0) totalEconomicValue += companyCarImputationNet;
  if (ashalPay > 0) totalEconomicValue += ashalPay;
  if (includeInsuranceRefund) totalEconomicValue += insuranceRefundMonthly + regFeeRefundMonthly;
  if (includeStudyFund) totalEconomicValue += studyFundEmployer + recoveryStudyFundEmployer + clothingStudyFundEmployer;
  if (includePension) totalEconomicValue += pensionEmployer + recoveryPensionEmployer + gemelEmployer + benefitGemelEmployer;
  if (includeRecovery) totalEconomicValue += recoveryPay;
  if (includeClothing) totalEconomicValue += clothing;
  if (includeGifts) totalEconomicValue += gifts;
  if (inclCibus) totalEconomicValue += cibus;
  if (inclPhone) totalEconomicValue += phone;
  if (mealAllowance) totalEconomicValue += mealAllowance;
  totalEconomicValue -= benefitEmployeeDed;

  return {
    baseSalary, pensionableSalary, studyFundBase, overtimePay, ot125h, ot150h, carGross, maonotPay,
    totalGross, taxableGross, points, miluimPoints, taxCreditValue, localityBenefit,
    incomeTax, socialSecurity, pensionDed, studyFundDed, unionDues, unionFee, committeeDues,
    totalDeductions, netSalary, insuranceRefundMonthly, regFeeRefundMonthly,
    studyFundEmployer, pensionEmployer, severanceEmployer, totalEconomicValue,
    cibus, phone, clothing, gifts, mealAllowance: mealAllowance || 0,
    hourlyRate: gradeHourlyRate, recoveryPay, recoveryDays, travelAllowance,
    companyCarImputation, companyCarImputationNet, carEcoDiscount, oncallPay, premiumPay,
    effectiveTravelPay, carGrossFixed, carNetFixed, carNetVariable, carNet, ashalPay,
    // חדש
    carGrossUp, carGrossUpTax,
    gemelDed, gemelEmployer, gemelRate, otherEmployerContrib, benefitEmployeeDed,
    savingsCredit,
    mealImputation, giftImputation, phoneImputation, benefitsImputation,
    unionPct,
    severanceRate: sevRate,
    recoveryDayRate: RECOVERY_DAY_RATE,
  };
}
