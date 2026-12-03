import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export const INQUIRY_SENDER_ROLES = ['customer', 'employee'] as const;
export type InquirySenderRole = (typeof INQUIRY_SENDER_ROLES)[number];

export interface ICatalogItemSnapshot {
  name: string;
  type: string;
  purity: number;
  gold_tola: number;
}

export interface IInquiryMessage extends Document {
  thread_id: Types.ObjectId;
  sender_role: InquirySenderRole;
  sender_employee_id: Types.ObjectId | null;
  body: string;
  catalog_item_id: Types.ObjectId | null;
  catalog_item_snapshot: ICatalogItemSnapshot | null;
  created_at: Date;
}

const CatalogItemSnapshotSchema = new Schema<ICatalogItemSnapshot>(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    purity: { type: Number, required: true },
    gold_tola: { type: Number, required: true },
  },
  { _id: false }
);

const InquiryMessageSchema = new Schema<IInquiryMessage>(
  {
    thread_id: {
      type: Schema.Types.ObjectId,
      ref: 'InquiryThread',
      required: true,
    },
    sender_role: {
      type: String,
      enum: INQUIRY_SENDER_ROLES,
      required: true,
    },
    sender_employee_id: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    body: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
    },
    catalog_item_id: {
      type: Schema.Types.ObjectId,
      ref: 'CatalogItem',
      default: null,
    },
    catalog_item_snapshot: {
      type: CatalogItemSnapshotSchema,
      default: null,
    },
    created_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'inquiry_messages',
    timestamps: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

InquiryMessageSchema.index({ thread_id: 1, created_at: 1 });

export const InquiryMessage: Model<IInquiryMessage> =
  mongoose.models.InquiryMessage ||
  mongoose.model<IInquiryMessage>('InquiryMessage', InquiryMessageSchema);
