import { z } from 'zod';
import { ORDER_STATUSES } from './order-status';
import { normalizePhone } from './pricing';

export const createCatalogItemSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(120),
  type: z.string().trim().min(1, 'Item type is required').max(60),
  purity: z.coerce
    .number()
    .finite()
    .positive('Carat / purity must be greater than 0')
    .max(100, 'Purity cannot exceed 100'),
  gold_tola: z.coerce
    .number()
    .finite()
    .positive('Gold weight (tola) must be greater than 0'),
  making_charge_per_piece: z.coerce
    .number()
    .finite()
    .min(0, 'Making charge per piece cannot be negative')
    .default(0),
  making_charge_per_tola: z.coerce
    .number()
    .finite()
    .min(0, 'Making charge per tola cannot be negative')
    .default(0),
});

export const updateCatalogItemSchema = createCatalogItemSchema.partial();

export const createCatalogueOrderSchema = z.object({
  items: z
    .array(
      z.object({
        catalog_item_id: z.string().trim().min(1, 'Catalogue item ID is required'),
        quantity: z.coerce
          .number()
          .int('Quantity must be a whole number')
          .min(1, 'Quantity must be at least 1')
          .default(1),
      })
    )
    .min(1, 'Select at least one catalogue item'),
  notes: z.string().trim().max(2000).default(''),
});

export const createMakerSchema = z.object({
  name: z.string().trim().min(1, 'Maker name is required').max(120),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => normalizePhone(val).replace(/^\+/, '').length >= 6,
      'Enter a valid phone number (at least 6 digits)'
    ),
  address: z.string().trim().max(300).optional().default(''),
});

export const updateMakerSchema = z.object({
  name: z.string().trim().min(1, 'Maker name is required').max(120).optional(),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => normalizePhone(val).replace(/^\+/, '').length >= 6,
      'Enter a valid phone number (at least 6 digits)'
    )
    .optional(),
  address: z.string().trim().max(300).optional(),
});

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(1, 'Employee name is required').max(120),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => normalizePhone(val).replace(/^\+/, '').length >= 6,
      'Enter a valid mobile number (at least 6 digits)'
    ),
  address: z.string().trim().max(300).optional().default(''),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(1, 'Employee name is required').max(120).optional(),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => normalizePhone(val).replace(/^\+/, '').length >= 6,
      'Enter a valid mobile number (at least 6 digits)'
    )
    .optional(),
  address: z.string().trim().max(300).optional(),
  is_active: z.boolean().optional(),
});

export const sendInquiryMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message cannot exceed 2000 characters'),
  catalog_item_id: z.string().trim().min(1).nullable().optional(),
});

export const shopInquiryReplySchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Reply cannot be empty')
    .max(2000, 'Reply cannot exceed 2000 characters'),
});

export const updateInquiryThreadSchema = z.object({
  status: z.enum(['open', 'resolved']).optional(),
  employee_id: z.string().trim().min(1).optional(),
});

export const constantsSchema = z.object({
  gold_rate_per_tola: z.coerce
    .number()
    .finite()
    .min(0, 'Gold rate per tola cannot be negative'),
  making_charge_per_piece: z.coerce
    .number()
    .finite()
    .min(0, 'Making charge per piece cannot be negative'),
  making_charge_per_tola: z.coerce
    .number()
    .finite()
    .min(0, 'Making charge per tola cannot be negative'),
});

export const orderItemInputSchema = z.object({
  item_name: z.string().trim().min(1, 'Item name is required'),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1'),
  gold_tola: z.coerce
    .number()
    .finite()
    .positive('Gold weight (tola) must be greater than 0'),
  purity: z.coerce
    .number()
    .finite()
    .positive('Purity must be greater than 0')
    .max(100, 'Purity cannot exceed 100'),
  making_charge_per_piece: z.coerce
    .number()
    .finite()
    .min(0, 'Making charge per piece cannot be negative')
    .optional(),
  making_charge_per_tola: z.coerce
    .number()
    .finite()
    .min(0, 'Making charge per tola cannot be negative')
    .optional(),
});

export const oldGoldInputSchema = z.object({
  gold_tola: z.coerce
    .number()
    .finite()
    .positive('Old gold weight (tola) must be greater than 0'),
  purity: z.coerce
    .number()
    .finite()
    .positive('Purity must be greater than 0')
    .max(100, 'Purity cannot exceed 100'),
  depreciation_percentage: z.coerce
    .number()
    .finite()
    .min(0, 'Depreciation % cannot be negative')
    .max(100, 'Depreciation % cannot exceed 100'),
});

export const createOrderSchema = z.object({
  customer_name: z.string().trim().min(1, 'Customer name is required'),
  customer_phone: z
    .string()
    .trim()
    .refine(
      (val) => normalizePhone(val).replace(/^\+/, '').length >= 6,
      'Enter a valid phone number (at least 6 digits)'
    ),
  order_date: z.string().optional(),
  gold_rate_per_tola: z.coerce
    .number()
    .finite()
    .positive('Gold rate must be greater than 0')
    .optional(),
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Add at least one jewelry item to the order'),
  old_gold_entries: z.array(oldGoldInputSchema).default([]),
  advance_amount: z.coerce
    .number()
    .finite()
    .min(0, 'Advance amount cannot be negative')
    .default(0),
  expected_delivery_date: z.string().nullable().optional(),
  maker_id: z.string().nullable().optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  notes: z.string().trim().max(2000).default(''),
});

export const quoteItemInputSchema = z.object({
  item_name: z.string().trim().min(1, 'Item name is required'),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1'),
  gold_tola: z.coerce
    .number()
    .finite()
    .positive('Gold weight (tola) must be greater than 0'),
  purity: z.coerce
    .number()
    .finite()
    .positive('Purity must be greater than 0')
    .max(100, 'Purity cannot exceed 100'),
});

export const createQuoteRequestSchema = z.object({
  items: z
    .array(quoteItemInputSchema)
    .min(1, 'Add at least one jewelry item to the request'),
  old_gold_entries: z
    .array(
      z.object({
        gold_tola: z.coerce
          .number()
          .finite()
          .positive('Old gold weight (tola) must be greater than 0'),
        purity: z.coerce
          .number()
          .finite()
          .positive('Purity must be greater than 0')
          .max(100, 'Purity cannot exceed 100'),
      })
    )
    .default([]),
  notes: z.string().trim().max(2000).default(''),
});

export const confirmQuoteSchema = z.object({
  gold_rate_per_tola: z.coerce
    .number()
    .finite()
    .positive('Gold rate must be greater than 0'),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        making_charge_per_piece: z.coerce.number().finite().min(0),
        making_charge_per_tola: z.coerce.number().finite().min(0),
      })
    )
    .min(1, 'Pricing for at least one item is required'),
  old_gold_entries: z
    .array(
      z.object({
        id: z.string().min(1),
        depreciation_percentage: z.coerce
          .number()
          .finite()
          .min(0, 'Depreciation % cannot be negative')
          .max(100, 'Depreciation % cannot exceed 100'),
      })
    )
    .default([]),
  advance_amount: z.coerce
    .number()
    .finite()
    .min(0, 'Advance amount cannot be negative')
    .default(0),
  expected_delivery_date: z.string().nullable().optional(),
  maker_id: z.string().nullable().optional(),
});

export const updateOrderSchema = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    maker_id: z.string().nullable().optional(),
    expected_delivery_date: z.string().nullable().optional(),
    actual_delivery_date: z.string().nullable().optional(),
    advance_amount: z.coerce
      .number()
      .finite()
      .min(0, 'Advance amount cannot be negative')
      .optional(),
    add_payment: z.coerce
      .number()
      .finite()
      .positive('Payment amount must be greater than 0')
      .optional(),
    add_old_gold: z
      .object({
        gold_tola: z.coerce
          .number()
          .finite()
          .positive('Old gold weight must be greater than 0'),
        purity: z.coerce
          .number()
          .finite()
          .min(1, 'Purity must be at least 1K')
          .max(24, 'Purity cannot exceed 24K'),
        depreciation_percentage: z.coerce
          .number()
          .finite()
          .min(0, 'Depreciation cannot be negative')
          .max(100, 'Depreciation cannot exceed 100%')
          .default(20),
        gold_rate_per_tola: z.coerce
          .number()
          .finite()
          .positive('Gold rate must be greater than 0')
          .optional(),
      })
      .optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine(
    (data) =>
      !(data.advance_amount !== undefined && data.add_payment !== undefined),
    'Specify either advance_amount or add_payment, not both'
  );

export type ConstantsInput = z.infer<typeof constantsSchema>;
export type CreateCatalogItemInput = z.infer<typeof createCatalogItemSchema>;
export type UpdateCatalogItemInput = z.infer<typeof updateCatalogItemSchema>;
export type CreateCatalogueOrderInput = z.infer<typeof createCatalogueOrderSchema>;
export type CreateMakerInput = z.infer<typeof createMakerSchema>;
export type UpdateMakerInput = z.infer<typeof updateMakerSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type SendInquiryMessageInput = z.infer<typeof sendInquiryMessageSchema>;
export type ShopInquiryReplyInput = z.infer<typeof shopInquiryReplySchema>;
export type UpdateInquiryThreadInput = z.infer<typeof updateInquiryThreadSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type CreateQuoteRequestInput = z.infer<typeof createQuoteRequestSchema>;
export type ConfirmQuoteInput = z.infer<typeof confirmQuoteSchema>;
