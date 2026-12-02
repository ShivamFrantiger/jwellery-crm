import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMaker extends Document {
  name: string;
  phone: string;
  address: string;
}

const MakerSchema = new Schema<IMaker>(
  {
    name: {
      type: String,
      required: [true, 'Maker name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Maker phone number is required'],
      unique: true,
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    collection: 'makers',
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

MakerSchema.index({ name: 1 });

export const Maker: Model<IMaker> =
  mongoose.models.Maker || mongoose.model<IMaker>('Maker', MakerSchema);
