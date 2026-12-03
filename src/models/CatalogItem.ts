import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ICatalogItem extends Document {
  name: string;
  type: string;
  purity: number;
  gold_tola: number;
  making_charge_per_piece: number;
  making_charge_per_tola: number;
  created_at: Date;
  updated_at: Date;
}

const CatalogItemSchema = new Schema<ICatalogItem>(
  {
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'Item type is required'],
      trim: true,
    },
    purity: {
      type: Number,
      required: [true, 'Purity (carat) is required'],
      min: [0.1, 'Purity must be greater than 0'],
      max: [100, 'Purity cannot exceed 100'],
    },
    gold_tola: {
      type: Number,
      required: [true, 'Gold weight (tola) is required'],
      min: [0.0001, 'Gold weight must be greater than 0'],
    },
    making_charge_per_piece: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Making charge per piece cannot be negative'],
    },
    making_charge_per_tola: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Making charge per tola cannot be negative'],
    },
  },
  {
    collection: 'catalog_items',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

CatalogItemSchema.index({ type: 1, name: 1 });
CatalogItemSchema.index({ created_at: -1 });

export const CatalogItem: Model<ICatalogItem> =
  mongoose.models.CatalogItem ||
  mongoose.model<ICatalogItem>('CatalogItem', CatalogItemSchema);
