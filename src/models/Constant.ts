import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IConstant extends Document {
  gold_rate_per_tola: number;
  making_charge_per_piece: number;
  making_charge_per_tola: number;
  updated_at: Date;
}

const ConstantSchema = new Schema<IConstant>(
  {
    gold_rate_per_tola: {
      type: Number,
      required: true,
      min: [0, 'Gold rate cannot be negative'],
    },
    making_charge_per_piece: {
      type: Number,
      required: true,
      min: [0, 'Making charge per piece cannot be negative'],
    },
    making_charge_per_tola: {
      type: Number,
      required: true,
      min: [0, 'Making charge per tola cannot be negative'],
    },
  },
  {
    collection: 'constants',
    timestamps: { createdAt: false, updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

export const Constant: Model<IConstant> =
  mongoose.models.Constant ||
  mongoose.model<IConstant>('Constant', ConstantSchema);
