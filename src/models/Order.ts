import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { ORDER_STATUSES, type OrderStatus } from '@/lib/order-status';

export { ORDER_STATUSES, type OrderStatus };

export interface IOrder extends Document {
  customer_id: Types.ObjectId;
  maker_id: Types.ObjectId | null;
  order_date: Date;
  gold_rate_per_tola: number;
  total_gold_tola: number;
  total_pieces: number;
  total_gold_price: number;
  total_making_charge: number;
  total_amount: number;
  advance_amount: number;
  total_old_gold_value: number;
  remaining_amount: number;
  expected_delivery_date: Date | null;
  actual_delivery_date: Date | null;
  status: OrderStatus;
  notes: string;
  created_at: Date;
  updated_at: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    customer_id: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    maker_id: {
      type: Schema.Types.ObjectId,
      ref: 'Maker',
      default: null,
    },
    order_date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    gold_rate_per_tola: {
      type: Number,
      required: true,
      min: 0,
    },
    total_gold_tola: {
      type: Number,
      required: true,
      min: 0,
    },
    total_pieces: {
      type: Number,
      required: true,
      min: 1,
    },
    total_gold_price: {
      type: Number,
      required: true,
      min: 0,
    },
    total_making_charge: {
      type: Number,
      required: true,
      min: 0,
    },
    total_amount: {
      type: Number,
      required: true,
      min: 0,
    },
    advance_amount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    total_old_gold_value: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    remaining_amount: {
      type: Number,
      required: true,
    },
    expected_delivery_date: {
      type: Date,
      default: null,
    },
    actual_delivery_date: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
      default: 'pending',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    collection: 'orders',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

OrderSchema.index({ customer_id: 1, order_date: -1 });
OrderSchema.index({ order_date: -1 });
OrderSchema.index({ status: 1, expected_delivery_date: 1 });
OrderSchema.index({ maker_id: 1, status: 1 });

export const Order: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);
