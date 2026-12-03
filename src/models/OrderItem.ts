import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IOrderItem extends Document {
  order_id: Types.ObjectId;
  catalog_item_id?: Types.ObjectId | null;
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

const OrderItemSchema = new Schema<IOrderItem>(
  {
    order_id: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    catalog_item_id: {
      type: Schema.Types.ObjectId,
      ref: 'CatalogItem',
      default: null,
    },
    item_name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
    },
    item_type: {
      type: String,
      default: '',
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
    },
    gold_tola: {
      type: Number,
      required: true,
      min: [0, 'Gold weight cannot be negative'],
    },
    purity: {
      type: Number,
      required: true,
      min: [0, 'Purity cannot be negative'],
    },
    gold_rate_per_tola: {
      type: Number,
      required: true,
      min: 0,
    },
    making_charge_per_piece: {
      type: Number,
      required: true,
      min: 0,
    },
    making_charge_per_tola: {
      type: Number,
      required: true,
      min: 0,
    },
    gold_amount: {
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
  },
  {
    collection: 'order_items',
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

OrderItemSchema.index({ order_id: 1 });

export const OrderItem: Model<IOrderItem> =
  mongoose.models.OrderItem ||
  mongoose.model<IOrderItem>('OrderItem', OrderItemSchema);
