import type { Model } from 'mongoose';
import {
  CatalogItem,
  Constant,
  Customer,
  Maker,
  OldGold,
  Order,
  OrderItem,
} from '@/models';

/**
 * Builds a presentation-friendly description of the MongoDB schema by
 * introspecting the real Mongoose models (no DB connection required), so the
 * /database page always matches `src/models/`. Only the plain-English
 * descriptions and relationship wording below are hand-written.
 */

export type CollectionKey =
  | 'customers'
  | 'makers'
  | 'catalog_items'
  | 'constants'
  | 'orders'
  | 'order_items'
  | 'old_gold';

export interface SchemaField {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  required: boolean;
  unique: boolean;
  indexed: boolean;
  refCollection: CollectionKey | null;
  snapshotFromConstants: boolean;
  min: number | null;
  max: number | null;
  defaultValue: string | null;
  enumValues: string[];
  auto: boolean;
  description: string;
}

export interface SchemaCollection {
  key: CollectionKey;
  modelName: string;
  label: string;
  description: string;
  fields: SchemaField[];
  indexes: string[];
}

export interface SchemaRelationship {
  from: CollectionKey;
  fromField: string;
  to: CollectionKey;
  toField: string;
  kind: 'reference' | 'snapshot';
  cardinality: string;
  title: string;
  description: string;
}

const COLLECTION_INFO: Record<
  CollectionKey,
  { model: Model<never>; label: string; description: string }
> = {
  customers: {
    model: Customer as unknown as Model<never>,
    label: 'Customers',
    description: 'Every customer of the shop, identified by their phone number.',
  },
  makers: {
    model: Maker as unknown as Model<never>,
    label: 'Makers',
    description: 'Artisans/karigars who craft custom jewelry orders.',
  },
  catalog_items: {
    model: CatalogItem as unknown as Model<never>,
    label: 'Catalogue Items',
    description: 'Pre-built jewelry items created by the shop that customers can order directly.',
  },
  constants: {
    model: Constant as unknown as Model<never>,
    label: 'Constants',
    description: "The shop's current gold rate and default making charges, updated each morning.",
  },
  orders: {
    model: Order as unknown as Model<never>,
    label: 'Orders',
    description: 'One order per customer visit or request — holds totals, payments, delivery and status.',
  },
  order_items: {
    model: OrderItem as unknown as Model<never>,
    label: 'Order Items',
    description: 'The individual jewellery pieces inside an order, each priced separately.',
  },
  old_gold: {
    model: OldGold as unknown as Model<never>,
    label: 'Old Gold',
    description: 'Old gold handed in by the customer as part-payment (trade-in) for an order.',
  },
};

export const COLLECTION_ORDER: CollectionKey[] = [
  'customers',
  'makers',
  'catalog_items',
  'constants',
  'orders',
  'order_items',
  'old_gold',
];

const MODEL_TO_COLLECTION: Record<string, CollectionKey> = {
  Customer: 'customers',
  Maker: 'makers',
  Constant: 'constants',
  Order: 'orders',
  OrderItem: 'order_items',
  OldGold: 'old_gold',
};

const COMMON_DESCRIPTIONS: Record<string, string> = {
  _id: 'Unique ID automatically assigned by MongoDB.',
  created_at: 'When the record was created (set automatically).',
  updated_at: 'When the record was last changed (set automatically).',
};

const FIELD_DESCRIPTIONS: Record<CollectionKey, Record<string, string>> = {
  customers: {
    name: 'Customer’s full name.',
    phone: 'Mobile number — the customer’s unique login and lookup key (digits only).',
  },
  makers: {
    name: 'Maker’s full name.',
    phone: 'Unique mobile number of the maker.',
    address: 'Optional workshop or home address.',
  },
  catalog_items: {
    name: 'Display name of the pre-built jewelry item.',
    type: 'Category/type (e.g. Ring, Necklace, Bangle).',
    purity: 'Carat / purity (e.g. 22 for 22K).',
    gold_tola: 'Standard gold weight in tola.',
    making_charge_per_piece: 'Optional per-piece making charge.',
    making_charge_per_tola: 'Optional per-tola making charge.',
  },
  constants: {
    gold_rate_per_tola: 'Today’s gold rate per tola, set by the shop each morning.',
    making_charge_per_piece: 'Default making charge added for every piece.',
    making_charge_per_tola: 'Default making charge added per tola of gold.',
  },
  orders: {
    customer_id: 'The customer who placed this order (links to Customers).',
    maker_id: 'The maker assigned to craft this order (links to Makers, optional).',
    order_date: 'Date the order was placed.',
    gold_rate_per_tola: 'Gold rate copied from Constants when the order was created — never changes afterwards.',
    total_gold_tola: 'Total gold weight of all items, in tola.',
    total_pieces: 'Total number of pieces across all items.',
    total_gold_price: 'Total value of the gold across all items.',
    total_making_charge: 'Total making charges across all items.',
    total_amount: 'Final bill amount (gold price + making charges).',
    advance_amount: 'Advance paid by the customer.',
    total_old_gold_value: 'Value of old gold traded in, deducted from the bill.',
    remaining_amount: 'Balance still to be paid (total − advance − old gold).',
    expected_delivery_date: 'Promised delivery date, if set.',
    actual_delivery_date: 'Date the order was actually delivered.',
    status: 'Where the order is in its lifecycle.',
    notes: 'Free-text notes from staff.',
  },
  order_items: {
    order_id: 'The order this item belongs to (links to Orders).',
    item_name: 'Name of the piece, e.g. “Ring”, “Necklace”.',
    quantity: 'Number of identical pieces.',
    gold_tola: 'Gold weight per item line, in tola.',
    purity: 'Gold purity (e.g. 22K / 24K value).',
    gold_rate_per_tola: 'Gold rate copied from Constants at order time.',
    making_charge_per_piece: 'Making charge per piece copied from Constants (can be overridden).',
    making_charge_per_tola: 'Making charge per tola copied from Constants (can be overridden).',
    gold_amount: 'Value of the gold in this line.',
    total_making_charge: 'Making charges for this line.',
    total_amount: 'Line total (gold amount + making charge).',
  },
  old_gold: {
    order_id: 'The order this trade-in is applied to (links to Orders).',
    gold_tola: 'Weight of the old gold, in tola.',
    purity: 'Purity of the old gold.',
    depreciation_percentage: 'Deduction applied to the old gold’s value (0–100%).',
    gold_rate_per_tola: 'Gold rate copied from Constants at order time.',
    total_amount: 'Credit given to the customer for this old gold.',
  },
};

/** Fields whose value is copied from the Constants collection at order time. */
const SNAPSHOT_FIELDS: Partial<Record<CollectionKey, string[]>> = {
  orders: ['gold_rate_per_tola'],
  order_items: ['gold_rate_per_tola', 'making_charge_per_piece', 'making_charge_per_tola'],
  old_gold: ['gold_rate_per_tola'],
};

function firstValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function formatDefault(value: unknown, type: string): string | null {
  if (value === undefined) return null;
  if (typeof value === 'function') return type === 'Date' ? 'now' : 'auto';
  if (value === null) return 'null';
  if (value === '') return '""';
  return String(value);
}

function buildCollection(key: CollectionKey): SchemaCollection {
  const info = COLLECTION_INFO[key];
  const schema = info.model.schema;
  const indexes = schema.indexes();

  const indexedFields = new Set<string>();
  const uniqueFields = new Set<string>();
  for (const [spec, options] of indexes) {
    for (const field of Object.keys(spec)) indexedFields.add(field);
    if (options?.unique && Object.keys(spec).length === 1) {
      uniqueFields.add(Object.keys(spec)[0]);
    }
  }

  const fields: SchemaField[] = [];
  for (const [name, path] of Object.entries(schema.paths)) {
    if (name === '__v') continue;
    const options = (path as unknown as { options: Record<string, unknown> }).options ?? {};
    const type = (path as unknown as { instance: string }).instance;
    const isAuto = name === '_id' || name === 'created_at' || name === 'updated_at';
    const ref = typeof options.ref === 'string' ? options.ref : null;
    const min = firstValue(options.min);
    const max = firstValue(options.max);

    fields.push({
      name,
      type,
      isPrimaryKey: name === '_id',
      required: Boolean(firstValue(options.required)) || isAuto,
      unique: name === '_id' || Boolean(options.unique) || uniqueFields.has(name),
      indexed: indexedFields.has(name),
      refCollection: ref ? (MODEL_TO_COLLECTION[ref] ?? null) : null,
      snapshotFromConstants: SNAPSHOT_FIELDS[key]?.includes(name) ?? false,
      min: typeof min === 'number' ? min : null,
      max: typeof max === 'number' ? max : null,
      defaultValue: isAuto ? null : formatDefault(options.default, type),
      enumValues: Array.isArray(options.enum) ? options.enum.map(String) : [],
      auto: isAuto,
      description: FIELD_DESCRIPTIONS[key][name] ?? COMMON_DESCRIPTIONS[name] ?? '',
    });
  }

  // _id first, then schema-defined fields, then automatic timestamps.
  const rank = (f: SchemaField) => (f.name === '_id' ? 0 : f.auto ? 2 : 1);
  fields.sort((a, b) => rank(a) - rank(b));

  return {
    key,
    modelName: info.model.modelName,
    label: info.label,
    description: info.description,
    fields,
    indexes: indexes.map(([spec, options]) => {
      const cols = Object.entries(spec)
        .map(([field, dir]) => `${field} ${dir === -1 ? '↓' : '↑'}`)
        .join(', ');
      return options?.unique ? `${cols} (unique)` : cols;
    }),
  };
}

export const RELATIONSHIPS: SchemaRelationship[] = [
  {
    from: 'customers',
    fromField: '_id',
    to: 'orders',
    toField: 'customer_id',
    kind: 'reference',
    cardinality: '1 : N',
    title: 'A customer places orders',
    description:
      'One customer can have many orders. Each order stores the customer’s ID in customer_id.',
  },
  {
    from: 'makers',
    fromField: '_id',
    to: 'orders',
    toField: 'maker_id',
    kind: 'reference',
    cardinality: '1 : 0..N',
    title: 'A maker crafts assigned orders',
    description:
      'One maker can be assigned to many orders. Each assigned order stores the maker’s ID in maker_id.',
  },
  {
    from: 'orders',
    fromField: '_id',
    to: 'order_items',
    toField: 'order_id',
    kind: 'reference',
    cardinality: '1 : N',
    title: 'An order contains items',
    description:
      'Every order has one or more items (ring, chain, …). Each item stores its order’s ID in order_id.',
  },
  {
    from: 'orders',
    fromField: '_id',
    to: 'old_gold',
    toField: 'order_id',
    kind: 'reference',
    cardinality: '1 : 0..N',
    title: 'An order may include old-gold trade-ins',
    description:
      'An order can have zero or more old-gold entries, credited against the bill. Each stores order_id.',
  },
  {
    from: 'constants',
    fromField: 'gold_rate_per_tola',
    to: 'orders',
    toField: 'gold_rate_per_tola',
    kind: 'snapshot',
    cardinality: 'copy',
    title: 'Today’s rates are copied into each order',
    description:
      'When an order is created, the current gold rate and making charges are copied onto the order, its items and old-gold entries. Changing the rate tomorrow never alters past bills.',
  },
];

export function getDatabaseSchema(): SchemaCollection[] {
  return COLLECTION_ORDER.map(buildCollection);
}
