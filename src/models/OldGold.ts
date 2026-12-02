import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IOldGold extends Document {
  order_id: Types.ObjectId;
  gold_tola: number;
  purity: number;
  depreciation_percentage: number;
  gold_rate_per_tola: number;
  total_amount: number;
  created_at: Date;
}

const OldGoldSchema = new Schema<IOldGold>(
  {
    order_id: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    gold_tola: {
      type: Number,
      required: true,
      min: [0, 'Old gold weight cannot be negative'],
    },
    purity: {
      type: Number,
      required: true,
      min: [0, 'Purity cannot be negative'],
    },
    depreciation_percentage: {
      type: Number,
      required: true,
      min: [0, 'Depreciation percentage cannot be negative'],
      max: [100, 'Depreciation percentage cannot exceed 100'],
    },
    gold_rate_per_tola: {
      type: Number,
      required: true,
      min: 0,
    },
    total_amount: {
      type: Number,
      required: true,
      min: 0,
    },
    created_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'old_gold',
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

OldGoldSchema.index({ order_id: 1 });
OldGoldSchema.index({ created_at: -1 });

export const OldGold: Model<IOldGold> =
  mongoose.models.OldGold ||
  mongoose.model<IOldGold>('OldGold', OldGoldSchema);
