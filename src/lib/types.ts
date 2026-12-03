import type { OrderStatus } from './order-status';
import type { InquiryThreadStatus } from '@/models/InquiryThread';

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

export interface MakerDTO {
  id: string;
  name: string;
  phone: string;
  address: string;
}

export interface CatalogItemDTO {
  id: string;
  name: string;
  type: string;
  purity: number;
  gold_tola: number;
  making_charge_per_piece: number;
  making_charge_per_tola: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItemDTO {
  id: string;
  order_id: string;
  catalog_item_id?: string | null;
  item_name: string;
  item_type?: string;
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
  maker_id: string | null;
  maker: MakerDTO | null;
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

export type ReportTab = 'total' | 'gold' | 'money';

export interface ShopReportSummaryDTO extends CumulativeSummaryDTO {
  total_gold_price: number;
  total_settled: number;
  collection_rate_pct: number;
  unpaid_orders_count: number;
  avg_order_value: number;
  old_gold_entries_count: number;
  avg_old_gold_depreciation_pct: number;
  quote_requests_count: number;
  cancelled_orders_count: number;
}

export interface MakerOrderAssignmentDTO {
  id: string;
  order_date: string;
  expected_delivery_date: string | null;
  status: OrderStatus;
  total_gold_tola: number;
  total_pieces: number;
  customer_name: string;
  customer_phone: string;
  items: Array<{
    id: string;
    item_name: string;
    quantity: number;
    gold_tola: number;
    purity: number;
  }>;
}

export interface MakerWorkloadDTO extends MakerDTO {
  active_orders_count: number;
  completed_orders_count: number;
  active_gold_tola: number;
  active_pieces: number;
  active_orders: MakerOrderAssignmentDTO[];
  completed_orders: MakerOrderAssignmentDTO[];
}

export interface ReportOrderRowDTO {
  id: string;
  order_date: string;
  local_date: string;
  customer_name: string;
  customer_phone: string;
  maker_name: string | null;
  items_summary: string;
  purities_summary: string;
  total_pieces: number;
  total_gold_tola: number;
  old_gold_tola: number;
  net_gold_tola: number;
  total_gold_price: number;
  total_making_charge: number;
  total_amount: number;
  advance_amount: number;
  total_old_gold_value: number;
  total_settled: number;
  remaining_amount: number;
  status: OrderStatus;
}

export interface PurityBreakdownRow {
  purity: number;
  label: string;
  ordered_gold_tola: number;
  old_gold_tola: number;
}

export interface StatusBreakdownRow {
  status: OrderStatus;
  count: number;
  total_amount: number;
  total_gold_tola: number;
}

export interface FullShopReportResponse {
  from: string | null;
  to: string | null;
  summary: ShopReportSummaryDTO;
  days: DailyGoldReportRow[];
  orders: ReportOrderRowDTO[];
  purityBreakdown: PurityBreakdownRow[];
  statusBreakdown: StatusBreakdownRow[];
}

export interface EmployeeDTO {
  id: string;
  name: string;
  phone: string;
  address: string;
  is_active: boolean;
  assigned_users_count: number;
  last_assigned_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EmployeeOverviewDTO extends EmployeeDTO {
  open_threads_count: number;
  unread_messages_count: number;
}

export interface CatalogItemSnapshotDTO {
  id: string | null;
  name: string;
  type: string;
  purity: number;
  gold_tola: number;
}

export interface UserInquiryMessageDTO {
  id: string;
  sender_role: 'customer' | 'shop';
  body: string;
  catalog_item: CatalogItemSnapshotDTO | null;
  created_at: string;
}

export interface UserInquiryThreadDTO {
  id: string;
  shop_name: string;
  status: InquiryThreadStatus;
  last_message_at: string;
  unread_count: number;
  messages: UserInquiryMessageDTO[];
}

export interface ShopInquiryMessageDTO {
  id: string;
  thread_id: string;
  sender_role: 'customer' | 'employee';
  sender_employee_id: string | null;
  sender_employee_name: string | null;
  body: string;
  catalog_item: CatalogItemSnapshotDTO | null;
  created_at: string;
}

export interface ShopInquiryThreadSummaryDTO {
  id: string;
  customer: CustomerDTO;
  employee: {
    id: string;
    name: string;
    phone: string;
    is_active: boolean;
  } | null;
  status: InquiryThreadStatus;
  last_message_at: string;
  last_message_preview: string;
  unread_by_employee: number;
  created_at: string;
}

export interface ShopInquiryThreadDetailDTO extends ShopInquiryThreadSummaryDTO {
  messages: ShopInquiryMessageDTO[];
}
