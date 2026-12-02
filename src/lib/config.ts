export const SHOP_CONFIG = {
  shopName: process.env.NEXT_PUBLIC_SHOP_NAME || 'Swarna Atelier Jewellers',
  district: process.env.NEXT_PUBLIC_SHOP_DISTRICT || 'District Main Market',
  currencySymbol: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || 'Rs.',
  timezone: process.env.SHOP_TIMEZONE || 'Asia/Kolkata',
  tolaToGrams: 11.664,
} as const;
