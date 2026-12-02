import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateOldGoldValue,
  calculateOrderItemPricing,
  calculateOrderTotals,
  gramsToTola,
  normalizePhone,
  tolaToGrams,
} from './pricing';

test('normalizePhone strips spaces, dashes, and parentheses while preserving leading plus', () => {
  assert.equal(normalizePhone(' 98410-00001 '), '9841000001');
  assert.equal(normalizePhone('+977 (984) 100-0001'), '+9779841000001');
});

test('gramsToTola and tolaToGrams convert half tola (5.832 g) accurately', () => {
  assert.equal(gramsToTola(5.832), 0.5);
  assert.equal(tolaToGrams(0.5), 5.832);
  assert.equal(gramsToTola(11.664), 1);
});

test('calculateOrderItemPricing applies gold rate plus piece and tola making charges', () => {
  const pricing = calculateOrderItemPricing({
    quantity: 2,
    gold_tola: 0.5,
    gold_rate_per_tola: 160000,
    making_charge_per_piece: 1500,
    making_charge_per_tola: 4000,
  });

  assert.equal(pricing.gold_amount, 80000);
  assert.equal(pricing.total_making_charge, 5000); // (2 * 1500) + (0.5 * 4000)
  assert.equal(pricing.total_amount, 85000);
});

test('calculateOldGoldValue applies depreciation percentage correctly', () => {
  const credit = calculateOldGoldValue({
    gold_tola: 0.5,
    gold_rate_per_tola: 100000,
    depreciation_percentage: 20,
  });

  // 0.5 * 100000 * 0.8 = 40000
  assert.equal(credit, 40000);
});

test('calculateOrderTotals reproduces shop workflow example cleanly', () => {
  const item = calculateOrderItemPricing({
    quantity: 1,
    gold_tola: 0.5,
    gold_rate_per_tola: 190000,
    making_charge_per_piece: 3000,
    making_charge_per_tola: 4000,
  });
  // gold = 95,000; making = 3,000 + 2,000 = 5,000; total = 1,00,000
  assert.equal(item.total_amount, 100000);

  const oldGoldCredit = calculateOldGoldValue({
    gold_tola: 0.5,
    gold_rate_per_tola: 100000,
    depreciation_percentage: 20,
  }); // 40,000

  const summary = calculateOrderTotals({
    items: [{ quantity: 1, gold_tola: 0.5, ...item }],
    oldGoldEntries: [{ gold_tola: 0.5, total_amount: oldGoldCredit }],
    advance_amount: 50000,
  });

  assert.equal(summary.total_gold_tola, 0.5);
  assert.equal(summary.total_pieces, 1);
  assert.equal(summary.total_gold_price, 95000);
  assert.equal(summary.total_making_charge, 5000);
  assert.equal(summary.total_amount, 100000);
  assert.equal(summary.total_old_gold_tola, 0.5);
  assert.equal(summary.total_old_gold_value, 40000);
  assert.equal(summary.remaining_amount, 10000);
});
