import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEmployee extends Document {
  name: string;
  phone: string;
  address: string;
  is_active: boolean;
  assigned_users_count: number;
  last_assigned_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    name: {
      type: String,
      required: [true, 'Employee name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Employee phone number is required'],
      unique: true,
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    is_active: {
      type: Boolean,
      required: true,
      default: true,
    },
    assigned_users_count: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Assigned users count cannot be negative'],
    },
    last_assigned_at: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'employees',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

EmployeeSchema.index({ name: 1 });
EmployeeSchema.index({
  is_active: 1,
  assigned_users_count: 1,
  last_assigned_at: 1,
  _id: 1,
});

export const Employee: Model<IEmployee> =
  mongoose.models.Employee ||
  mongoose.model<IEmployee>('Employee', EmployeeSchema);
