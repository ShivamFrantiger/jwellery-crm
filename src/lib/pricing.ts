import { SHOP_CONFIG } from './config';

export const TOLA_TO_GRAMS = SHOP_CONFIG.tolaToGrams;

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundTola(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

export function gramsToTola(grams: number): number {
  if (!Number.isFinite(grams) || grams < 0) return 0;
  return roundTola(grams / TOLA_TO_GRAMS);
}

export function tolaToGrams(tola: number): number {
  if (!Number.isFinite(tola) || tola < 0) return 0;
  return roundTola(tola * TOLA_TO_GRAMS);
}

/**
 * Normalizes a customer phone number for reliable lookup and unique indexing
 * by removing whitespace, dashes, and parentheses while preserving digits and a leading '+'.
 */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digitsOnly}` : digitsOnly;
}

export interface OrderItemPricingInput {
  quantity: number;
  gold_tola: number;
  gold_rate_per_tola: number;
  making_charge_per_piece: number;
  making_charge_per_tola: number;
}

export interface OrderItemPricingResult {
  gold_amount: number;
  total_making_charge: number;
  total_amount: number;
}

export function calculateOrderItemPricing(
  input: OrderItemPricingInput
): OrderItemPricingResult {
  const gold_amount = roundCurrency(input.gold_tola * input.gold_rate_per_tola);
  const total_making_charge = roundCurrency(
    input.quantity * input.making_charge_per_piece +
      input.gold_tola * input.making_charge_per_tola
  );
  const total_amount = roundCurrency(gold_amount + total_making_charge);

  return {
    gold_amount,
    total_making_charge,
    total_amount,
  };
}

export interface OldGoldPricingInput {
  gold_tola: number;
  gold_rate_per_tola: number;
  depreciation_percentage: number;
}

export function calculateOldGoldValue(input: OldGoldPricingInput): number {
  const multiplier = 1 - input.depreciation_percentage / 100;
  return roundCurrency(
    Math.max(0, input.gold_tola * input.gold_rate_per_tola * multiplier)
  );
}

export interface OrderSummaryInput {
  items: Array<{
    quantity: number;
    gold_tola: number;
    gold_amount: number;
    total_making_charge: number;
    total_amount: number;
  }>;
  oldGoldEntries: Array<{
    gold_tola: number;
    total_amount: number;
  }>;
  advance_amount: number;
}

export interface OrderSummaryResult {
  total_gold_tola: number;
  total_pieces: number;
  total_gold_price: number;
  total_making_charge: number;
  total_amount: number;
  total_old_gold_tola: number;
  total_old_gold_value: number;
  remaining_amount: number;
}

export function calculateOrderTotals(input: OrderSummaryInput): OrderSummaryResult {
  let total_gold_tola = 0;
  let total_pieces = 0;
  let total_gold_price = 0;
  let total_making_charge = 0;
  let total_amount = 0;

  for (const item of input.items) {
    total_gold_tola += item.gold_tola;
    total_pieces += item.quantity;
    total_gold_price += item.gold_amount;
    total_making_charge += item.total_making_charge;
    total_amount += item.total_amount;
  }

  let total_old_gold_tola = 0;
  let total_old_gold_value = 0;
  for (const entry of input.oldGoldEntries) {
    total_old_gold_tola += entry.gold_tola;
    total_old_gold_value += entry.total_amount;
  }

  total_gold_tola = roundTola(total_gold_tola);
  total_gold_price = roundCurrency(total_gold_price);
  total_making_charge = roundCurrency(total_making_charge);
  total_amount = roundCurrency(total_amount);
  total_old_gold_tola = roundTola(total_old_gold_tola);
  total_old_gold_value = roundCurrency(total_old_gold_value);

  const remaining_amount = roundCurrency(
    total_amount - input.advance_amount - total_old_gold_value
  );

  return {
    total_gold_tola,
    total_pieces,
    total_gold_price,
    total_making_charge,
    total_amount,
    total_old_gold_tola,
    total_old_gold_value,
    remaining_amount,
  };
}

export const GOLD_GST_RATE = 0.03;
export const MAKING_GST_RATE = 0.05;

/**
 * Computes GST-inclusive grand total and remaining balance due from an order's
 * gold price (3% GST), making charge (5% GST), and recorded payments.
 */
export function calculateOrderFinalAmounts(input: {
  gold_price: number;
  making_charge: number;
  advance_amount: number;
  total_old_gold_value: number;
}): {
  subtotal: number;
  gold_gst: number;
  making_gst: number;
  gst: number;
  grand_total: number;
  remaining_due: number;
} {
  const goldPrice = roundCurrency(input.gold_price);
  const makingCharge = roundCurrency(input.making_charge);
  const subtotal = roundCurrency(goldPrice + makingCharge);
  const gold_gst = roundCurrency(goldPrice * GOLD_GST_RATE);
  const making_gst = roundCurrency(makingCharge * MAKING_GST_RATE);
  const gst = roundCurrency(gold_gst + making_gst);
  const grand_total = roundCurrency(subtotal + gst);
  const remaining_due = roundCurrency(
    Math.max(0, grand_total - input.advance_amount - input.total_old_gold_value)
  );
  return { subtotal, gold_gst, making_gst, gst, grand_total, remaining_due };
}

export function formatCurrency(
  amount: number,
  symbol: string = SHOP_CONFIG.currencySymbol
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${safe < 0 ? '-' : ''}${symbol} ${formatted}`;
}

export function formatTola(tola: number): string {
  const safe = Number.isFinite(tola) ? roundTola(tola) : 0;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(safe);
}

export function formatPurity(purity: number): string {
  if (!Number.isFinite(purity)) return '—';
  return purity <= 24 ? `${purity}K` : `${purity}%`;
}
