import type { OrderStatus } from './order-status';

export interface ConstantDTO {
  id: string;
  gold_rate_per_tola: number;
  making_charge_per_piece: number;
  making_charge_per_tola: number;
  updated_at: string;
}

export interface CustomerDTO {
  id: string;
  name: string;
  phone: string;
  created_at: string;
}

export interface OrderItemDTO {
  id: string;
  order_id: string;
  item_name: string;
  quantity: number;
  gold_tola: number;
  purity: number;
  gold_rate_per_tola: number;
  making_charge_per_piece: number;
  making_charge_per_tola: number;
  gold_amount: number;
  total_making_charge: number;
  total_amount: number;
}

export interface OldGoldDTO {
  id: string;
  order_id: string;
  gold_tola: number;
  purity: number;
  depreciation_percentage: number;
  gold_rate_per_tola: number;
  total_amount: number;
  created_at: string;
}

export interface OrderDTO {
  id: string;
  customer_id: string;
  customer: CustomerDTO | null;
  order_date: string;
  gold_rate_per_tola: number;
  total_gold_tola: number;
  total_pieces: number;
  total_gold_price: number;
  total_making_charge: number;
  total_amount: number;
  advance_amount: number;
  total_old_gold_value: number;
  total_old_gold_tola: number;
  remaining_amount: number;
  expected_delivery_date: string | null;
  actual_delivery_date: string | null;
  status: OrderStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface OrderDetailDTO extends OrderDTO {
  items: OrderItemDTO[];
  old_gold_entries: OldGoldDTO[];
}

export interface CumulativeSummaryDTO {
  total_orders: number;
  total_pieces: number;
  total_gold_ordered_tola: number;
  total_old_gold_given_tola: number;
  net_gold_needed_tola: number;
  total_order_value: number;
  total_making_charge: number;
  total_advance_paid: number;
  total_old_gold_credit: number;
  total_remaining_balance: number;
}

export interface CustomerLookupResult {
  customer: CustomerDTO;
  summary: CumulativeSummaryDTO;
  orders: OrderDetailDTO[];
}

export interface CustomerSummaryDTO extends CustomerDTO {
  total_orders: number;
  total_gold_ordered_tola: number;
  total_old_gold_given_tola: number;
  total_order_value: number;
  total_remaining_balance: number;
  last_order_date: string | null;
}

export interface DailyGoldReportRow {
  date: string;
  order_count: number;
  total_pieces: number;
  requested_gold_tola: number;
  old_gold_received_tola: number;
  net_gold_needed_tola: number;
  total_order_value: number;
  total_advance_paid: number;
  total_old_gold_credit: number;
  total_remaining_balance: number;
}

export interface DailyReportResponse {
  days: DailyGoldReportRow[];
  shopSummary: CumulativeSummaryDTO;
}
