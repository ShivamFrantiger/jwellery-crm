import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export const INQUIRY_THREAD_STATUSES = ['open', 'resolved'] as const;
export type InquiryThreadStatus = (typeof INQUIRY_THREAD_STATUSES)[number];

export interface IInquiryThread extends Document {
  customer_id: Types.ObjectId;
  employee_id: Types.ObjectId;
  status: InquiryThreadStatus;
  last_message_at: Date;
  last_message_preview: string;
  unread_by_customer: number;
  unread_by_employee: number;
  created_at: Date;
  updated_at: Date;
}

const InquiryThreadSchema = new Schema<IInquiryThread>(
  {
    customer_id: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      unique: true,
    },
    employee_id: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    status: {
      type: String,
      enum: INQUIRY_THREAD_STATUSES,
      required: true,
      default: 'open',
    },
    last_message_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    last_message_preview: {
      type: String,
      default: '',
      trim: true,
    },
    unread_by_customer: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    unread_by_employee: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  {
    collection: 'inquiry_threads',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

InquiryThreadSchema.index({ employee_id: 1, last_message_at: -1 });
InquiryThreadSchema.index({ last_message_at: -1 });

export const InquiryThread: Model<IInquiryThread> =
  mongoose.models.InquiryThread ||
  mongoose.model<IInquiryThread>('InquiryThread', InquiryThreadSchema);
