# Database Architecture & Mongoose Schema Reference

This document defines the MongoDB Atlas database design for the **Jewelry Shop Automation & CRM** platform using **Mongoose ODM** with **TypeScript** in Next.js.

---

## 1. Design Principles

1. **Strictly 6 Collections**: The database maintains six normalized collections matching the core domain entities:
   - `customers`
   - `makers`
   - `constants`
   - `orders`
   - `order_items`
   - `old_gold`
2. **MongoDB-Native Identifiers (`ObjectId`)**: Every document uses MongoDB's native `_id: ObjectId` as its primary key (replacing SQL `UUID`s), with Mongoose virtual `id` string serialization enabled on JSON output. Foreign keys (`customer_id`, `order_id`) store `Schema.Types.ObjectId` with Mongoose `ref` definitions.
3. **Historical Price Immutability (Snapshot Pattern)**:
   - The `constants` collection holds the shop's current district gold rate and default making charges.
   - Whenever an order is created, active rates from `constants` are **copied** onto `orders`, `order_items`, and `old_gold` (with optional manual overrides on making charges).
   - Updating `constants` each morning **never** alters historical orders, line items, bills, or reports.
4. **Transactional Integrity**:
   - Creating or updating an order touches `orders`, `order_items`, and optionally `old_gold` (and `customers` upsert if new).
   - Multi-document writes execute inside a Mongoose `ClientSession` ACID transaction (`session.withTransaction(...)`), which is supported out of the box on MongoDB Atlas replica set clusters.
5. **Precision & Server-Side Calculations**:
   - All monetary values and weights are stored as `Number` and computed/validated **server-side** before persistence.
   - Weights (`gold_tola`) are rounded to **4 decimal places** (`Math.round(v * 10000) / 10000`) to preserve precision (e.g., `0.5` tola, `5.832` g equivalents).
   - Currency amounts are rounded to **2 decimal places** (`Math.round(v * 100) / 100`).

---

## 2. Collection Relationship Overview

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : "places (customer_id)"
    MAKERS ||--o{ ORDERS : "crafts (maker_id)"
    ORDERS ||--|{ ORDER_ITEMS : "contains (order_id)"
    ORDERS ||--o{ OLD_GOLD : "trades in (order_id)"
    CONSTANTS ..o{ ORDERS : "snapshots rate at creation"
    CONSTANTS ..o{ ORDER_ITEMS : "snapshots defaults at creation"
    CONSTANTS ..o{ OLD_GOLD : "snapshots gold rate at creation"

    CUSTOMERS {
        ObjectId _id PK
        String name
        String phone UK
        Date created_at
        Date updated_at
    }

    MAKERS {
        ObjectId _id PK
        String name
        String phone UK
        String address
    }

    CONSTANTS {
        ObjectId _id PK
        Number gold_rate_per_tola
        Number making_charge_per_piece
        Number making_charge_per_tola
        Date updated_at
    }

    ORDERS {
        ObjectId _id PK
        ObjectId customer_id FK
        ObjectId maker_id FK
        Date order_date
        Number gold_rate_per_tola
        Number total_gold_tola
        Number total_pieces
        Number total_gold_price
        Number total_making_charge
        Number total_amount
        Number advance_amount
        Number total_old_gold_value
        Number remaining_amount
        Date expected_delivery_date
        Date actual_delivery_date
        String status
        String notes
    }

    ORDER_ITEMS {
        ObjectId _id PK
        ObjectId order_id FK
        String item_name
        Number quantity
        Number gold_tola
        Number purity
        Number gold_rate_per_tola
        Number making_charge_per_piece
        Number making_charge_per_tola
        Number gold_amount
        Number total_making_charge
        Number total_amount
    }

    OLD_GOLD {
        ObjectId _id PK
        ObjectId order_id FK
        Number gold_tola
        Number purity
        Number depreciation_percentage
        Number gold_rate_per_tola
        Number total_amount
        Date created_at
    }
```

---

## 3. Collections & Mongoose Schemas

### 3.1 `customers` (Model: `Customer`)

Stores registered clients. Phone number is the primary lookup key for both shop staff and customer transaction history views.

| Field | Mongoose Type | TS Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | `Types.ObjectId` | Auto-generated | Unique customer identifier |
| `name` | `String` | `string` | Required, trimmed | Customer full name |
| `phone` | `String` | `string` | Required, unique, trimmed | Normalized phone number (e.g., 10-digit / E.164) |
| `created_at` | `Date` | `Date` | Auto (`timestamps`) | Registration timestamp |
| `updated_at` | `Date` | `Date` | Auto (`timestamps`) | Last profile update timestamp |

#### Indexes
- `{ phone: 1 }` — **Unique** index for O(1) lookup by phone number and preventing duplicate accounts.
- `{ name: 1 }` — Index for quick name search in the jeweler CRM.

#### Mongoose Schema (`src/models/Customer.ts`)

```ts
import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ICustomer extends Document {
  name: string;
  phone: string;
  created_at: Date;
  updated_at: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
    },
  },
  {
    collection: 'customers',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

CustomerSchema.index({ name: 1 });

export const Customer: Model<ICustomer> =
  mongoose.models.Customer || mongoose.model<ICustomer>('Customer', CustomerSchema);
```

#### Example Document

```json
{
  "_id": "674f1a2b8c9d0e1f2a3b4c5d",
  "name": "Sita Sharma",
  "phone": "9841000001",
  "created_at": "2026-12-01T09:15:00.000Z",
  "updated_at": "2026-12-01T09:15:00.000Z"
}
```

---

### 3.2 `constants` (Model: `Constant`)

Singleton configuration collection storing the shop's current district gold rate and default making charges. Updated manually by the jeweler each morning.

| Field | Mongoose Type | TS Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | `Types.ObjectId` | Auto-generated | Configuration document ID |
| `gold_rate_per_tola` | `Number` | `number` | Required, `min: 0` | Current daily gold price per 1 tola |
| `making_charge_per_piece` | `Number` | `number` | Required, `min: 0` | Default making charge per piece |
| `making_charge_per_tola` | `Number` | `number` | Required, `min: 0` | Default making charge per tola |
| `updated_at` | `Date` | `Date` | Auto (`timestamps`) | Timestamp of last daily rate update |

#### Usage Pattern
- Maintained as a single active document (fetched via `Constant.findOne().sort({ updated_at: -1 })` and updated via `Constant.findOneAndUpdate({}, payload, { upsert: true, new: true })`).

#### Mongoose Schema (`src/models/Constant.ts`)

```ts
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
  mongoose.models.Constant || mongoose.model<IConstant>('Constant', ConstantSchema);
```

#### Example Document

```json
{
  "_id": "674f10008c9d0e1f2a3b0001",
  "gold_rate_per_tola": 160000,
  "making_charge_per_piece": 1500,
  "making_charge_per_tola": 5000,
  "updated_at": "2026-12-01T06:30:00.000Z"
}
```

---

### 3.3 `orders` (Model: `Order`)

Represents a customer transaction / order header, holding snapshotted gold rates, aggregated totals across `order_items` and `old_gold`, advance payment, remaining balance, and maker processing/delivery tracking.

| Field | Mongoose Type | TS Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | `Types.ObjectId` | Auto-generated | Unique order / bill identifier |
| `customer_id` | `ObjectId` | `Types.ObjectId` | Required, `ref: 'Customer'` | Reference to customer in `customers` |
| `order_date` | `Date` | `Date` | Required, default `Date.now` | Order placement timestamp |
| `gold_rate_per_tola` | `Number` | `number` | Required, `min: 0` | Snapshot of active gold rate at order creation |
| `total_gold_tola` | `Number` | `number` | Required, `min: 0` | Sum of `gold_tola` across all `order_items` |
| `total_pieces` | `Number` | `number` | Required, `min: 1`, integer | Sum of `quantity` across all `order_items` |
| `total_gold_price` | `Number` | `number` | Required, `min: 0` | Sum of `gold_amount` across all `order_items` |
| `total_making_charge` | `Number` | `number` | Required, `min: 0` | Sum of `total_making_charge` across all `order_items` |
| `total_amount` | `Number` | `number` | Required, `min: 0` | Grand total (`total_gold_price + total_making_charge`) |
| `advance_amount` | `Number` | `number` | Required, default `0`, `min: 0` | Cash/digital advance paid by customer |
| `total_old_gold_value` | `Number` | `number` | Required, default `0`, `min: 0` | Sum of `total_amount` across all `old_gold` entries |
| `remaining_amount` | `Number` | `number` | Required | Balance due (`total_amount - advance_amount - total_old_gold_value`) |
| `expected_delivery_date` | `Date \| null` | `Date \| null` | Default `null` | Maker's quoted completion/return date |
| `actual_delivery_date` | `Date \| null` | `Date \| null` | Default `null` | Date jewelry was completed/delivered |
| `status` | `String` | `OrderStatus` | Enum, default `'pending'` | `'pending' \| 'with_maker' \| 'ready' \| 'delivered' \| 'cancelled'` |
| `notes` | `String` | `string` | Default `''`, trimmed | Maker instructions, design details, or remarks |

#### Indexes
- `{ customer_id: 1, order_date: -1 }` — Fast lookup of a customer's complete chronological order history.
- `{ order_date: -1 }` — Fast daily shop ledger & Daily Gold Demand Report queries.
- `{ status: 1, expected_delivery_date: 1 }` — Fast maker queue & overdue/pending delivery board.

#### Mongoose Schema (`src/models/Order.ts`)

```ts
import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export const ORDER_STATUSES = [
  'pending',
  'with_maker',
  'ready',
  'delivered',
  'cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface IOrder extends Document {
  customer_id: Types.ObjectId;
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

export const Order: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);
```

#### Example Document

```json
{
  "_id": "674f21008c9d0e1f2a3b5001",
  "customer_id": "674f1a2b8c9d0e1f2a3b4c5d",
  "order_date": "2026-12-01T10:30:00.000Z",
  "gold_rate_per_tola": 160000,
  "total_gold_tola": 0.5,
  "total_pieces": 1,
  "total_gold_price": 80000,
  "total_making_charge": 4000,
  "total_amount": 84000,
  "advance_amount": 30000,
  "total_old_gold_value": 44000,
  "remaining_amount": 10000,
  "expected_delivery_date": "2026-12-04T00:00:00.000Z",
  "actual_delivery_date": null,
  "status": "with_maker",
  "notes": "22K plain ring, size 14. Maker: Ramesh (3 days).",
  "created_at": "2026-12-01T10:30:00.000Z",
  "updated_at": "2026-12-01T10:35:00.000Z"
}
```

---

### 3.4 `order_items` (Model: `OrderItem`)

Line items belonging to an order. Multiple jewelry pieces/designs can belong to a single order, each snapshotting (or overriding) the making charges and gold rate at creation time.

| Field | Mongoose Type | TS Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | `Types.ObjectId` | Auto-generated | Unique line item identifier |
| `order_id` | `ObjectId` | `Types.ObjectId` | Required, `ref: 'Order'` | Parent order in `orders` |
| `item_name` | `String` | `string` | Required, trimmed | Jewelry item description (e.g., "Gold Ring") |
| `quantity` | `Number` | `number` | Required, `min: 1`, integer | Number of pieces for this line item |
| `gold_tola` | `Number` | `number` | Required, `min: 0` | Total gold weight (in tola) for this line item |
| `purity` | `Number` | `number` | Required, `min: 0` | Jewelry purity (e.g., `22`, `24`, or `%` like `91.6`) |
| `gold_rate_per_tola` | `Number` | `number` | Required, `min: 0` | Snapshotted gold rate per tola |
| `making_charge_per_piece` | `Number` | `number` | Required, `min: 0` | Snapshotted (or overridden) making charge per piece |
| `making_charge_per_tola` | `Number` | `number` | Required, `min: 0` | Snapshotted (or overridden) making charge per tola |
| `gold_amount` | `Number` | `number` | Required, `min: 0` | `gold_tola * gold_rate_per_tola` |
| `total_making_charge` | `Number` | `number` | Required, `min: 0` | `(quantity * making_charge_per_piece) + (gold_tola * making_charge_per_tola)` |
| `total_amount` | `Number` | `number` | Required, `min: 0` | `gold_amount + total_making_charge` |

#### Indexes
- `{ order_id: 1 }` — Fast retrieval of all line items for an order/bill.

#### Mongoose Schema (`src/models/OrderItem.ts`)

```ts
import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IOrderItem extends Document {
  order_id: Types.ObjectId;
  item_name: string;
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
    item_name: {
      type: String,
      required: [true, 'Item name is required'],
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
  mongoose.models.OrderItem || mongoose.model<IOrderItem>('OrderItem', OrderItemSchema);
```

#### Example Document

```json
{
  "_id": "674f21008c9d0e1f2a3b5011",
  "order_id": "674f21008c9d0e1f2a3b5001",
  "item_name": "Plain Gold Ring",
  "quantity": 1,
  "gold_tola": 0.5,
  "purity": 22,
  "gold_rate_per_tola": 160000,
  "making_charge_per_piece": 1500,
  "making_charge_per_tola": 5000,
  "gold_amount": 80000,
  "total_making_charge": 4000,
  "total_amount": 84000
}
```

---

### 3.5 `old_gold` (Model: `OldGold`)

Old-gold trade-in entries linked to an order. Multiple old-gold pieces can be submitted against a single order, each with its own weight, purity, and manually assessed depreciation percentage.

| Field | Mongoose Type | TS Type | Constraints / Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | `Types.ObjectId` | Auto-generated | Unique old-gold entry identifier |
| `order_id` | `ObjectId` | `Types.ObjectId` | Required, `ref: 'Order'` | Associated order in `orders` |
| `gold_tola` | `Number` | `number` | Required, `min: 0` | Weight of old gold given (in tola) |
| `purity` | `Number` | `number` | Required, `min: 0` | Assessed purity of old gold |
| `depreciation_percentage` | `Number` | `number` | Required, `min: 0`, `max: 100` | Manual depreciation % deducted from market gold value |
| `gold_rate_per_tola` | `Number` | `number` | Required, `min: 0` | Snapshotted daily gold rate per tola |
| `total_amount` | `Number` | `number` | Required, `min: 0` | `gold_tola * gold_rate_per_tola * (1 - depreciation_percentage / 100)` |
| `created_at` | `Date` | `Date` | Required, default `Date.now` | Entry creation timestamp |

#### Indexes
- `{ order_id: 1 }` — Fast lookup of old-gold trade-ins for an order and `$lookup` joins in Daily Gold Demand Reports.
- `{ created_at: -1 }` — Supports date-filtered old-gold intake summaries.

#### Mongoose Schema (`src/models/OldGold.ts`)

```ts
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
  mongoose.models.OldGold || mongoose.model<IOldGold>('OldGold', OldGoldSchema);
```

#### Example Document

```json
{
  "_id": "674f21008c9d0e1f2a3b5021",
  "order_id": "674f21008c9d0e1f2a3b5001",
  "gold_tola": 0.34375,
  "purity": 20,
  "depreciation_percentage": 20,
  "gold_rate_per_tola": 160000,
  "total_amount": 44000,
  "created_at": "2026-12-01T10:30:00.000Z"
}
```

---

## 4. Core Calculation & Aggregation Formulas

### 4.1 Line Item Pricing (`order_items`)

For each item in an order:

$$\text{gold\_amount} = \text{gold\_tola} \times \text{gold\_rate\_per\_tola}$$

$$\text{total\_making\_charge} = (\text{quantity} \times \text{making\_charge\_per\_piece}) + (\text{gold\_tola} \times \text{making\_charge\_per\_tola})$$

$$\text{total\_amount} = \text{gold\_amount} + \text{total\_making\_charge}$$

### 4.2 Old Gold Valuation (`old_gold`)

For each old-gold entry attached to an order:

$$\text{total\_amount} = \text{gold\_tola} \times \text{gold\_rate\_per\_tola} \times \left(1 - \frac{\text{depreciation\_percentage}}{100}\right)$$

### 4.3 Order Summary (`orders`)

Aggregated from child `order_items` and `old_gold` documents:

- $\text{total\_gold\_tola} = \sum \text{order\_items.gold\_tola}$
- $\text{total\_pieces} = \sum \text{order\_items.quantity}$
- $\text{total\_gold\_price} = \sum \text{order\_items.gold\_amount}$
- $\text{total\_making\_charge} = \sum \text{order\_items.total\_making\_charge}$
- $\text{total\_amount} = \text{total\_gold\_price} + \text{total\_making\_charge}$
- $\text{total\_old\_gold\_value} = \sum \text{old\_gold.total\_amount}$
- $\text{remaining\_amount} = \text{total\_amount} - \text{advance\_amount} - \text{total\_old\_gold\_value}$

### 4.4 Daily Gold Demand Report (MongoDB Aggregation)

Computes how much raw gold the shop needs to source on any given date (excluding `cancelled` orders):

$$\text{Net Gold Needed (tola)} = \text{Requested Gold (tola)} - \text{Old Gold Received (tola)}$$

```ts
// Daily Gold Demand aggregation on Order model
const report = await Order.aggregate([
  {
    $match: {
      status: { $ne: 'cancelled' },
      order_date: { $gte: dayStart, $lte: dayEnd },
    },
  },
  {
    $lookup: {
      from: 'old_gold',
      localField: '_id',
      foreignField: 'order_id',
      as: 'old_gold_entries',
    },
  },
  {
    $addFields: {
      order_old_gold_tola: { $sum: '$old_gold_entries.gold_tola' },
    },
  },
  {
    $group: {
      _id: {
        $dateToString: { format: '%Y-%m-%d', date: '$order_date', timezone: shopTimezone },
      },
      order_count: { $sum: 1 },
      requested_gold_tola: { $sum: '$total_gold_tola' },
      old_gold_received_tola: { $sum: '$order_old_gold_tola' },
      total_revenue: { $sum: '$total_amount' },
    },
  },
  {
    $addFields: {
      net_gold_needed_tola: {
        $subtract: ['$requested_gold_tola', '$old_gold_received_tola'],
      },
    },
  },
  { $sort: { _id: -1 } },
]);
```

### 4.5 Customer & Shop Cumulative Summaries

- **Customer Cumulative Summary (via `phone`)**:
  1. Look up customer in `customers` by normalized `phone`.
  2. Aggregate `orders` matching `customer_id` (`status: { $ne: 'cancelled' }`) with `$lookup` on `old_gold` to return:
     - `total_orders`
     - `total_pieces`
     - `total_gold_ordered_tola`
     - `total_old_gold_given_tola`
     - `total_order_value`
     - `total_advance_paid`
     - `total_old_gold_credit`
     - `total_remaining_balance`
- **Shop Cumulative Summary**: Same aggregation across all non-cancelled `orders` (optionally filtered by date range or status).

---

## 5. Next.js + MongoDB Atlas Connection Caching

Because Next.js App Router executes across serverless/route-handler invocations and hot-reloads in development, Mongoose connections should be cached on `globalThis` (`src/lib/db.ts`):

```ts
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
};
global.mongooseCache = cached;

export async function connectDB(): Promise<typeof mongoose> {
  if (!MONGODB_URI) {
    throw new Error('Please define the MONGODB_URI environment variable.');
  }
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
    });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}
```

Ensure `.env.local` defines:
```env
MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority"
```
