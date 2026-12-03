import mongoose, { Types } from 'mongoose';
import {
  CatalogItem,
  Constant,
  Customer,
  Maker,
  OldGold,
  Order,
  OrderItem,
} from '@/models';
import { AppError } from './api-response';
import { SHOP_CONFIG } from './config';
import { connectDB } from './db';
import type { OrderStatus } from './order-status';
import {
  calculateOldGoldValue,
  calculateOrderFinalAmounts,
  calculateOrderItemPricing,
  calculateOrderTotals,
  formatPurity,
  normalizePhone,
  roundCurrency,
  roundTola,
} from './pricing';
import type {
  CatalogItemDTO,
  ConstantDTO,
  CumulativeSummaryDTO,
  CustomerDTO,
  CustomerLookupResult,
  CustomerSummaryDTO,
  DailyGoldReportRow,
  DailyReportResponse,
  FullShopReportResponse,
  MakerDTO,
  MakerOrderAssignmentDTO,
  MakerWorkloadDTO,
  OldGoldDTO,
  OrderDTO,
  OrderDetailDTO,
  OrderItemDTO,
  PurityBreakdownRow,
  ReportOrderRowDTO,
  ShopReportSummaryDTO,
  StatusBreakdownRow,
} from './types';
import type {
  ConfirmQuoteInput,
  ConstantsInput,
  CreateCatalogItemInput,
  CreateCatalogueOrderInput,
  CreateMakerInput,
  CreateOrderInput,
  CreateQuoteRequestInput,
  UpdateCatalogItemInput,
  UpdateMakerInput,
  UpdateOrderInput,
} from './validation';

type RawDoc = Record<string, unknown> & { _id: unknown };

function idStr(val: unknown): string {
  return String(val);
}

function isoStr(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  return new Date(String(val)).toISOString();
}

function nullableIsoStr(val: unknown): string | null {
  if (!val) return null;
  return isoStr(val);
}

function mapConstant(doc: RawDoc): ConstantDTO {
  return {
    id: idStr(doc._id),
    gold_rate_per_tola: Number(doc.gold_rate_per_tola),
    making_charge_per_piece: Number(doc.making_charge_per_piece),
    making_charge_per_tola: Number(doc.making_charge_per_tola),
    updated_at: isoStr(doc.updated_at),
  };
}

function mapCustomer(doc: RawDoc): CustomerDTO {
  return {
    id: idStr(doc._id),
    name: String(doc.name),
    phone: String(doc.phone),
    created_at: isoStr(doc.created_at),
  };
}

function mapMaker(doc: RawDoc): MakerDTO {
  return {
    id: idStr(doc._id),
    name: String(doc.name),
    phone: String(doc.phone),
    address: String(doc.address ?? ''),
  };
}

function mapCatalogItem(doc: RawDoc): CatalogItemDTO {
  return {
    id: idStr(doc._id),
    name: String(doc.name),
    type: String(doc.type),
    purity: Number(doc.purity),
    gold_tola: Number(doc.gold_tola),
    making_charge_per_piece: Number(doc.making_charge_per_piece ?? 0),
    making_charge_per_tola: Number(doc.making_charge_per_tola ?? 0),
    created_at: isoStr(doc.created_at),
    updated_at: isoStr(doc.updated_at),
  };
}

function mapOrderItem(doc: RawDoc): OrderItemDTO {
  return {
    id: idStr(doc._id),
    order_id: idStr(doc.order_id),
    catalog_item_id: doc.catalog_item_id ? idStr(doc.catalog_item_id) : null,
    item_name: String(doc.item_name),
    item_type: doc.item_type ? String(doc.item_type) : '',
    quantity: Number(doc.quantity),
    gold_tola: Number(doc.gold_tola),
    purity: Number(doc.purity),
    gold_rate_per_tola: Number(doc.gold_rate_per_tola),
    making_charge_per_piece: Number(doc.making_charge_per_piece),
    making_charge_per_tola: Number(doc.making_charge_per_tola),
    gold_amount: Number(doc.gold_amount),
    total_making_charge: Number(doc.total_making_charge),
    total_amount: Number(doc.total_amount),
  };
}

function mapOldGold(doc: RawDoc): OldGoldDTO {
  return {
    id: idStr(doc._id),
    order_id: idStr(doc.order_id),
    gold_tola: Number(doc.gold_tola),
    purity: Number(doc.purity),
    depreciation_percentage: Number(doc.depreciation_percentage),
    gold_rate_per_tola: Number(doc.gold_rate_per_tola),
    total_amount: Number(doc.total_amount),
    created_at: isoStr(doc.created_at),
  };
}

function mapOrder(
  doc: RawDoc,
  customer: CustomerDTO | null,
  totalOldGoldTola: number,
  maker: MakerDTO | null = null
): OrderDTO {
  const rawMakerId = doc.maker_id
    ? typeof doc.maker_id === 'object' && '_id' in doc.maker_id
      ? idStr((doc.maker_id as RawDoc)._id)
      : idStr(doc.maker_id)
    : null;
  return {
    id: idStr(doc._id),
    customer_id: idStr(
      typeof doc.customer_id === 'object' &&
        doc.customer_id !== null &&
        '_id' in doc.customer_id
        ? (doc.customer_id as RawDoc)._id
        : doc.customer_id
    ),
    customer,
    maker_id: rawMakerId,
    maker,
    order_date: isoStr(doc.order_date),
    gold_rate_per_tola: Number(doc.gold_rate_per_tola),
    total_gold_tola: Number(doc.total_gold_tola),
    total_pieces: Number(doc.total_pieces),
    total_gold_price: Number(doc.total_gold_price),
    total_making_charge: Number(doc.total_making_charge),
    total_amount: Number(doc.total_amount),
    advance_amount: Number(doc.advance_amount),
    total_old_gold_value: Number(doc.total_old_gold_value),
    total_old_gold_tola: roundTola(totalOldGoldTola),
    remaining_amount: Number(doc.remaining_amount),
    expected_delivery_date: nullableIsoStr(doc.expected_delivery_date),
    actual_delivery_date: nullableIsoStr(doc.actual_delivery_date),
    status: doc.status as OrderStatus,
    notes: String(doc.notes ?? ''),
    created_at: isoStr(doc.created_at),
    updated_at: isoStr(doc.updated_at),
  };
}

async function resolveMakerObjectId(
  makerId: string | null | undefined
): Promise<Types.ObjectId | null> {
  if (!makerId) return null;
  if (!Types.ObjectId.isValid(makerId)) {
    throw new AppError('Invalid maker ID', 400, 'INVALID_MAKER');
  }
  const exists = await Maker.exists({ _id: makerId });
  if (!exists) {
    throw new AppError('Selected maker not found', 404, 'MAKER_NOT_FOUND');
  }
  return new Types.ObjectId(makerId);
}

export async function getActiveConstants(): Promise<ConstantDTO | null> {
  await connectDB();
  const doc = await Constant.findOne().sort({ updated_at: -1 }).lean();
  return doc ? mapConstant(doc as unknown as RawDoc) : null;
}

export async function upsertConstants(
  input: ConstantsInput
): Promise<ConstantDTO> {
  await connectDB();
  const doc = await Constant.findOneAndUpdate(
    {},
    {
      $set: {
        gold_rate_per_tola: roundCurrency(input.gold_rate_per_tola),
        making_charge_per_piece: roundCurrency(input.making_charge_per_piece),
        making_charge_per_tola: roundCurrency(input.making_charge_per_tola),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  return mapConstant(doc as unknown as RawDoc);
}

export async function createOrderTransactional(
  input: CreateOrderInput
): Promise<OrderDetailDTO> {
  await connectDB();

  const activeConstant = await Constant.findOne()
    .sort({ updated_at: -1 })
    .lean();

  const needsDefaultRate = input.gold_rate_per_tola === undefined;
  const needsDefaultMaking = input.items.some(
    (item) =>
      item.making_charge_per_piece === undefined ||
      item.making_charge_per_tola === undefined
  );

  if (!activeConstant && (needsDefaultRate || needsDefaultMaking)) {
    throw new AppError(
      "Set today's gold rate and default making charges first before creating an order.",
      400,
      'CONSTANTS_NOT_SET'
    );
  }

  const orderGoldRate = roundCurrency(
    input.gold_rate_per_tola ?? Number(activeConstant!.gold_rate_per_tola)
  );
  const defaultPerPiece = Number(activeConstant?.making_charge_per_piece ?? 0);
  const defaultPerTola = Number(activeConstant?.making_charge_per_tola ?? 0);

  const computedItems = input.items.map((item) => {
    const goldTola = roundTola(item.gold_tola);
    const perPiece = roundCurrency(
      item.making_charge_per_piece ?? defaultPerPiece
    );
    const perTola = roundCurrency(
      item.making_charge_per_tola ?? defaultPerTola
    );
    const pricing = calculateOrderItemPricing({
      quantity: item.quantity,
      gold_tola: goldTola,
      gold_rate_per_tola: orderGoldRate,
      making_charge_per_piece: perPiece,
      making_charge_per_tola: perTola,
    });

    return {
      item_name: item.item_name.trim(),
      quantity: item.quantity,
      gold_tola: goldTola,
      purity: item.purity,
      gold_rate_per_tola: orderGoldRate,
      making_charge_per_piece: perPiece,
      making_charge_per_tola: perTola,
      ...pricing,
    };
  });

  const computedOldGold = input.old_gold_entries.map((entry) => {
    const goldTola = roundTola(entry.gold_tola);
    return {
      gold_tola: goldTola,
      purity: entry.purity,
      depreciation_percentage: entry.depreciation_percentage,
      gold_rate_per_tola: orderGoldRate,
      total_amount: calculateOldGoldValue({
        gold_tola: goldTola,
        gold_rate_per_tola: orderGoldRate,
        depreciation_percentage: entry.depreciation_percentage,
      }),
    };
  });

  const advanceAmount = roundCurrency(input.advance_amount);
  const totals = calculateOrderTotals({
    items: computedItems,
    oldGoldEntries: computedOldGold,
    advance_amount: advanceAmount,
  });

  const normalizedPhone = normalizePhone(input.customer_phone);
  const orderDate = input.order_date ? new Date(input.order_date) : new Date();
  const expectedDeliveryDate = input.expected_delivery_date
    ? new Date(input.expected_delivery_date)
    : null;
  const makerObjectId = await resolveMakerObjectId(input.maker_id);
  const status: OrderStatus =
    input.status ?? (makerObjectId ? 'with_maker' : 'pending');

  const session = await mongoose.startSession();
  let createdOrderId = '';

  try {
    await session.withTransaction(async () => {
      const customer = await Customer.findOneAndUpdate(
        { phone: normalizedPhone },
        {
          $set: { name: input.customer_name.trim() },
          $setOnInsert: { phone: normalizedPhone },
        },
        { upsert: true, new: true, session }
      );

      const [orderDoc] = await Order.create(
        [
          {
            customer_id: customer._id,
            maker_id: makerObjectId,
            order_date: orderDate,
            gold_rate_per_tola: orderGoldRate,
            total_gold_tola: totals.total_gold_tola,
            total_pieces: totals.total_pieces,
            total_gold_price: totals.total_gold_price,
            total_making_charge: totals.total_making_charge,
            total_amount: totals.total_amount,
            advance_amount: advanceAmount,
            total_old_gold_value: totals.total_old_gold_value,
            remaining_amount: totals.remaining_amount,
            expected_delivery_date: expectedDeliveryDate,
            actual_delivery_date: status === 'delivered' ? new Date() : null,
            status,
            notes: input.notes.trim(),
          },
        ],
        { session }
      );

      await OrderItem.insertMany(
        computedItems.map((item) => ({
          order_id: orderDoc._id,
          ...item,
        })),
        { session }
      );

      if (computedOldGold.length > 0) {
        await OldGold.insertMany(
          computedOldGold.map((entry) => ({
            order_id: orderDoc._id,
            ...entry,
            created_at: orderDate,
          })),
          { session }
        );
      }

      createdOrderId = String(orderDoc._id);
    });
  } finally {
    await session.endSession();
  }

  const detail = await getOrderDetail(createdOrderId);
  if (!detail) {
    throw new AppError('Order creation failed unexpectedly', 500);
  }
  return detail;
}

export async function createQuoteRequest(
  customerId: string,
  input: CreateQuoteRequestInput
): Promise<OrderDetailDTO> {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError('Invalid customer', 400, 'INVALID_CUSTOMER');
  }
  await connectDB();

  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new AppError('Customer not found', 404, 'NOT_FOUND');
  }

  const items = input.items.map((item) => ({
    item_name: item.item_name.trim(),
    quantity: item.quantity,
    gold_tola: roundTola(item.gold_tola),
    purity: item.purity,
    gold_rate_per_tola: 0,
    making_charge_per_piece: 0,
    making_charge_per_tola: 0,
    gold_amount: 0,
    total_making_charge: 0,
    total_amount: 0,
  }));

  const oldGoldEntries = input.old_gold_entries.map((entry) => ({
    gold_tola: roundTola(entry.gold_tola),
    purity: entry.purity,
    depreciation_percentage: 0,
    gold_rate_per_tola: 0,
    total_amount: 0,
  }));

  const totalGoldTola = roundTola(
    items.reduce((sum, item) => sum + item.gold_tola, 0)
  );
  const totalPieces = items.reduce((sum, item) => sum + item.quantity, 0);

  const session = await mongoose.startSession();
  let createdOrderId = '';

  try {
    await session.withTransaction(async () => {
      const [orderDoc] = await Order.create(
        [
          {
            customer_id: customer._id,
            order_date: new Date(),
            gold_rate_per_tola: 0,
            total_gold_tola: totalGoldTola,
            total_pieces: totalPieces,
            total_gold_price: 0,
            total_making_charge: 0,
            total_amount: 0,
            advance_amount: 0,
            total_old_gold_value: 0,
            remaining_amount: 0,
            expected_delivery_date: null,
            actual_delivery_date: null,
            status: 'quote_requested',
            notes: input.notes.trim(),
          },
        ],
        { session }
      );

      await OrderItem.insertMany(
        items.map((item) => ({ order_id: orderDoc._id, ...item })),
        { session }
      );

      if (oldGoldEntries.length > 0) {
        await OldGold.insertMany(
          oldGoldEntries.map((entry) => ({
            order_id: orderDoc._id,
            ...entry,
            created_at: new Date(),
          })),
          { session }
        );
      }

      createdOrderId = String(orderDoc._id);
    });
  } finally {
    await session.endSession();
  }

  const detail = await getOrderDetail(createdOrderId);
  if (!detail) {
    throw new AppError('Quote request creation failed unexpectedly', 500);
  }
  return detail;
}

export async function getOrdersForCustomer(
  customerId: string
): Promise<OrderDetailDTO[]> {
  if (!Types.ObjectId.isValid(customerId)) return [];
  await connectDB();

  const orderDocs = await Order.find({ customer_id: customerId })
    .sort({ order_date: -1, created_at: -1 })
    .lean();

  const orderIds = orderDocs.map((o) => o._id);
  const [itemDocs, oldGoldDocs] = await Promise.all([
    OrderItem.find({ order_id: { $in: orderIds } }).lean(),
    OldGold.find({ order_id: { $in: orderIds } })
      .sort({ created_at: 1 })
      .lean(),
  ]);

  const itemsByOrder = new Map<string, OrderItemDTO[]>();
  for (const item of itemDocs) {
    const mapped = mapOrderItem(item as unknown as RawDoc);
    const list = itemsByOrder.get(mapped.order_id) ?? [];
    list.push(mapped);
    itemsByOrder.set(mapped.order_id, list);
  }

  const oldGoldByOrder = new Map<string, OldGoldDTO[]>();
  for (const og of oldGoldDocs) {
    const mapped = mapOldGold(og as unknown as RawDoc);
    const list = oldGoldByOrder.get(mapped.order_id) ?? [];
    list.push(mapped);
    oldGoldByOrder.set(mapped.order_id, list);
  }

  return orderDocs.map((orderDoc) => {
    const oid = String(orderDoc._id);
    const items = itemsByOrder.get(oid) ?? [];
    const oldGoldEntries = oldGoldByOrder.get(oid) ?? [];
    const oldGoldTola = oldGoldEntries.reduce((s, g) => s + g.gold_tola, 0);

    return {
      ...mapOrder(orderDoc as unknown as RawDoc, null, oldGoldTola, null),
      maker_id: null,
      items,
      old_gold_entries: oldGoldEntries,
    };
  });
}

export async function confirmQuoteOrder(
  orderId: string,
  input: ConfirmQuoteInput
): Promise<OrderDetailDTO | null> {
  if (!Types.ObjectId.isValid(orderId)) return null;
  await connectDB();

  const existingOrder = await Order.findById(orderId);
  if (!existingOrder) return null;
  if (existingOrder.status !== 'quote_requested') {
    throw new AppError(
      'Only quote-requested orders can be confirmed',
      400,
      'INVALID_STATUS'
    );
  }

  const existingItems = await OrderItem.find({ order_id: existingOrder._id });
  const existingOldGold = await OldGold.find({ order_id: existingOrder._id });

  const orderGoldRate = roundCurrency(input.gold_rate_per_tola);

  const pricingById = new Map(input.items.map((i) => [i.id, i]));
  const depreciationById = new Map(
    input.old_gold_entries.map((e) => [e.id, e.depreciation_percentage])
  );

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const computedItems = existingItems.map((item) => {
        const pricing = pricingById.get(String(item._id));
        if (!pricing) {
          throw new AppError(
            `Missing pricing for item ${item.item_name}`,
            400,
            'MISSING_ITEM_PRICING'
          );
        }
        const perPiece = roundCurrency(pricing.making_charge_per_piece);
        const perTola = roundCurrency(pricing.making_charge_per_tola);
        const result = calculateOrderItemPricing({
          quantity: item.quantity,
          gold_tola: item.gold_tola,
          gold_rate_per_tola: orderGoldRate,
          making_charge_per_piece: perPiece,
          making_charge_per_tola: perTola,
        });

        item.gold_rate_per_tola = orderGoldRate;
        item.making_charge_per_piece = perPiece;
        item.making_charge_per_tola = perTola;
        item.gold_amount = result.gold_amount;
        item.total_making_charge = result.total_making_charge;
        item.total_amount = result.total_amount;

        return {
          quantity: item.quantity,
          gold_tola: item.gold_tola,
          ...result,
        };
      });

      const computedOldGold = existingOldGold.map((entry) => {
        const depreciation = depreciationById.get(String(entry._id)) ?? 0;
        const total_amount = calculateOldGoldValue({
          gold_tola: entry.gold_tola,
          gold_rate_per_tola: orderGoldRate,
          depreciation_percentage: depreciation,
        });

        entry.gold_rate_per_tola = orderGoldRate;
        entry.depreciation_percentage = depreciation;
        entry.total_amount = total_amount;

        return { gold_tola: entry.gold_tola, total_amount };
      });

      await Promise.all([
        ...existingItems.map((item) => item.save({ session })),
        ...existingOldGold.map((entry) => entry.save({ session })),
      ]);

      const advanceAmount = roundCurrency(input.advance_amount);
      const totals = calculateOrderTotals({
        items: computedItems,
        oldGoldEntries: computedOldGold,
        advance_amount: advanceAmount,
      });

      const expectedDeliveryDate = input.expected_delivery_date
        ? new Date(input.expected_delivery_date)
        : null;
      const makerObjectId = await resolveMakerObjectId(input.maker_id);

      existingOrder.gold_rate_per_tola = orderGoldRate;
      existingOrder.total_gold_tola = totals.total_gold_tola;
      existingOrder.total_pieces = totals.total_pieces;
      existingOrder.total_gold_price = totals.total_gold_price;
      existingOrder.total_making_charge = totals.total_making_charge;
      existingOrder.total_amount = totals.total_amount;
      existingOrder.advance_amount = advanceAmount;
      existingOrder.total_old_gold_value = totals.total_old_gold_value;
      existingOrder.remaining_amount = totals.remaining_amount;
      existingOrder.expected_delivery_date = expectedDeliveryDate;
      existingOrder.maker_id = makerObjectId;
      existingOrder.status = makerObjectId ? 'with_maker' : 'pending';

      await existingOrder.save({ session });
    });
  } finally {
    await session.endSession();
  }

  return getOrderDetail(orderId);
}

export async function listOrders(filters?: {
  status?: OrderStatus;
  phone?: string;
  date?: string;
  makerId?: string;
  limit?: number;
}): Promise<OrderDTO[]> {
  await connectDB();

  const match: Record<string, unknown> = {};
  if (filters?.status) {
    match.status = filters.status;
  }
  if (filters?.makerId && Types.ObjectId.isValid(filters.makerId)) {
    match.maker_id = new Types.ObjectId(filters.makerId);
  }

  if (filters?.phone?.trim()) {
    const normalized = normalizePhone(filters.phone);
    const matchingCustomers = await Customer.find({
      phone: { $regex: normalized.replace(/^\+/, '\\+?'), $options: 'i' },
    })
      .select('_id')
      .lean();
    match.customer_id = {
      $in: matchingCustomers.map((c) => c._id),
    };
  }

  const pipeline: mongoose.PipelineStage[] = [];

  if (filters?.date) {
    const dayStart = new Date(`${filters.date}T00:00:00.000Z`);
    const preFrom = new Date(dayStart.getTime() - 24 * 60 * 60 * 1000);
    const preTo = new Date(dayStart.getTime() + 48 * 60 * 60 * 1000);
    match.order_date = { $gte: preFrom, $lte: preTo };
  }

  if (Object.keys(match).length > 0) {
    pipeline.push({ $match: match });
  }

  if (filters?.date) {
    pipeline.push(
      {
        $addFields: {
          local_date: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$order_date',
              timezone: SHOP_CONFIG.timezone,
            },
          },
        },
      },
      { $match: { local_date: filters.date } }
    );
  }

  pipeline.push(
    { $sort: { order_date: -1, created_at: -1 } },
    ...(filters?.limit ? [{ $limit: filters.limit }] : []),
    {
      $lookup: {
        from: 'customers',
        localField: 'customer_id',
        foreignField: '_id',
        as: 'customer_doc',
      },
    },
    {
      $lookup: {
        from: 'makers',
        localField: 'maker_id',
        foreignField: '_id',
        as: 'maker_doc',
      },
    },
    {
      $lookup: {
        from: 'makers',
        localField: 'maker_id',
        foreignField: '_id',
        as: 'maker_doc',
      },
    },
    {
      $lookup: {
        from: 'old_gold',
        localField: '_id',
        foreignField: 'order_id',
        as: 'old_gold_entries',
      },
    }
  );

  const rows = await Order.aggregate(pipeline);

  return rows.map((row) => {
    const rawCustomer = Array.isArray(row.customer_doc)
      ? row.customer_doc[0]
      : null;
    const customer = rawCustomer
      ? mapCustomer(rawCustomer as unknown as RawDoc)
      : null;
    const rawMaker = Array.isArray(row.maker_doc) ? row.maker_doc[0] : null;
    const maker = rawMaker ? mapMaker(rawMaker as unknown as RawDoc) : null;
    const oldGoldTola = Array.isArray(row.old_gold_entries)
      ? row.old_gold_entries.reduce(
          (sum: number, g: { gold_tola?: number }) =>
            sum + Number(g.gold_tola ?? 0),
          0
        )
      : 0;
    return mapOrder(row as RawDoc, customer, oldGoldTola, maker);
  });
}

export async function getOrderDetail(
  orderId: string
): Promise<OrderDetailDTO | null> {
  if (!Types.ObjectId.isValid(orderId)) return null;
  await connectDB();

  const orderDoc = await Order.findById(orderId)
    .populate('customer_id')
    .populate('maker_id')
    .lean();
  if (!orderDoc) return null;

  const [itemDocs, oldGoldDocs] = await Promise.all([
    OrderItem.find({ order_id: orderDoc._id }).lean(),
    OldGold.find({ order_id: orderDoc._id }).sort({ created_at: 1 }).lean(),
  ]);

  const rawCustomer = orderDoc.customer_id as unknown as RawDoc | null;
  const customer =
    rawCustomer && '_id' in rawCustomer ? mapCustomer(rawCustomer) : null;

  const rawMaker = orderDoc.maker_id as unknown as RawDoc | null;
  const maker =
    rawMaker && '_id' in rawMaker ? mapMaker(rawMaker) : null;

  const items = itemDocs.map((d) => mapOrderItem(d as unknown as RawDoc));
  const oldGoldEntries = oldGoldDocs.map((d) =>
    mapOldGold(d as unknown as RawDoc)
  );
  const totalOldGoldTola = oldGoldEntries.reduce(
    (sum, entry) => sum + entry.gold_tola,
    0
  );

  return {
    ...mapOrder(orderDoc as unknown as RawDoc, customer, totalOldGoldTola, maker),
    items,
    old_gold_entries: oldGoldEntries,
  };
}

export async function updateOrder(
  orderId: string,
  input: UpdateOrderInput
): Promise<OrderDetailDTO | null> {
  if (!Types.ObjectId.isValid(orderId)) return null;
  await connectDB();

  const existing = await Order.findById(orderId);
  if (!existing) return null;

  if (input.maker_id !== undefined) {
    const makerObjectId = await resolveMakerObjectId(input.maker_id);
    existing.maker_id = makerObjectId;
    if (
      makerObjectId &&
      existing.status === 'pending' &&
      (input.status === undefined || input.status === 'pending')
    ) {
      existing.status = 'with_maker';
    } else if (
      !makerObjectId &&
      existing.status === 'with_maker' &&
      input.status === undefined
    ) {
      existing.status = 'pending';
    }
  }

  if (input.status !== undefined) {
    if (
      !(
        input.maker_id &&
        existing.status === 'with_maker' &&
        input.status === 'pending'
      )
    ) {
      existing.status = input.status;
    }
    if (
      input.status === 'delivered' &&
      input.actual_delivery_date === undefined &&
      !existing.actual_delivery_date
    ) {
      existing.actual_delivery_date = new Date();
    }
  }

  if (input.expected_delivery_date !== undefined) {
    existing.expected_delivery_date = input.expected_delivery_date
      ? new Date(input.expected_delivery_date)
      : null;
  }

  if (input.actual_delivery_date !== undefined) {
    existing.actual_delivery_date = input.actual_delivery_date
      ? new Date(input.actual_delivery_date)
      : null;
  }

  if (input.notes !== undefined) {
    existing.notes = input.notes.trim();
  }

  if (input.add_payment !== undefined) {
    existing.advance_amount = roundCurrency(
      existing.advance_amount + input.add_payment
    );
  } else if (input.advance_amount !== undefined) {
    existing.advance_amount = roundCurrency(input.advance_amount);
  }

  if (input.add_old_gold !== undefined) {
    const goldRate =
      input.add_old_gold.gold_rate_per_tola ?? existing.gold_rate_per_tola;
    const goldTola = roundTola(input.add_old_gold.gold_tola);
    const oldGoldValue = calculateOldGoldValue({
      gold_tola: goldTola,
      gold_rate_per_tola: goldRate,
      depreciation_percentage: input.add_old_gold.depreciation_percentage,
    });
    await OldGold.create({
      order_id: existing._id,
      gold_tola: goldTola,
      purity: input.add_old_gold.purity,
      depreciation_percentage: input.add_old_gold.depreciation_percentage,
      gold_rate_per_tola: goldRate,
      total_amount: oldGoldValue,
      created_at: new Date(),
    });
    existing.total_old_gold_value = roundCurrency(
      existing.total_old_gold_value + oldGoldValue
    );
  }

  existing.remaining_amount = roundCurrency(
    Math.max(
      0,
      existing.total_amount -
        existing.advance_amount -
        existing.total_old_gold_value
    )
  );

  await existing.save();
  return getOrderDetail(orderId);
}

function summarizeOrders(orders: OrderDetailDTO[]): CumulativeSummaryDTO {
  const activeOrders = orders.filter(
    (o) => o.status !== 'cancelled' && o.status !== 'quote_requested'
  );
  let total_pieces = 0;
  let total_gold_ordered_tola = 0;
  let total_old_gold_given_tola = 0;
  let total_order_value = 0;
  let total_making_charge = 0;
  let total_advance_paid = 0;
  let total_old_gold_credit = 0;
  let total_remaining_balance = 0;

  for (const order of activeOrders) {
    total_pieces += order.total_pieces;
    total_gold_ordered_tola += order.total_gold_tola;
    total_old_gold_given_tola += order.total_old_gold_tola;
    total_order_value += order.total_amount;
    total_making_charge += order.total_making_charge;
    total_advance_paid += order.advance_amount;
    total_old_gold_credit += order.total_old_gold_value;
    total_remaining_balance += order.remaining_amount;
  }

  total_gold_ordered_tola = roundTola(total_gold_ordered_tola);
  total_old_gold_given_tola = roundTola(total_old_gold_given_tola);

  return {
    total_orders: activeOrders.length,
    total_pieces,
    total_gold_ordered_tola,
    total_old_gold_given_tola,
    net_gold_needed_tola: roundTola(
      total_gold_ordered_tola - total_old_gold_given_tola
    ),
    total_order_value: roundCurrency(total_order_value),
    total_making_charge: roundCurrency(total_making_charge),
    total_advance_paid: roundCurrency(total_advance_paid),
    total_old_gold_credit: roundCurrency(total_old_gold_credit),
    total_remaining_balance: roundCurrency(total_remaining_balance),
  };
}

export async function lookupCustomerByPhone(
  rawPhone: string
): Promise<CustomerLookupResult | null> {
  const phone = normalizePhone(rawPhone);
  if (!phone) return null;
  await connectDB();

  const customerDoc = await Customer.findOne({ phone }).lean();
  if (!customerDoc) return null;

  const customer = mapCustomer(customerDoc as unknown as RawDoc);
  const orderDocs = await Order.find({ customer_id: customerDoc._id })
    .populate('maker_id')
    .sort({ order_date: -1, created_at: -1 })
    .lean();

  const orderIds = orderDocs.map((o) => o._id);
  const [itemDocs, oldGoldDocs] = await Promise.all([
    OrderItem.find({ order_id: { $in: orderIds } }).lean(),
    OldGold.find({ order_id: { $in: orderIds } })
      .sort({ created_at: 1 })
      .lean(),
  ]);

  const itemsByOrder = new Map<string, OrderItemDTO[]>();
  for (const item of itemDocs) {
    const mapped = mapOrderItem(item as unknown as RawDoc);
    const list = itemsByOrder.get(mapped.order_id) ?? [];
    list.push(mapped);
    itemsByOrder.set(mapped.order_id, list);
  }

  const oldGoldByOrder = new Map<string, OldGoldDTO[]>();
  for (const og of oldGoldDocs) {
    const mapped = mapOldGold(og as unknown as RawDoc);
    const list = oldGoldByOrder.get(mapped.order_id) ?? [];
    list.push(mapped);
    oldGoldByOrder.set(mapped.order_id, list);
  }

  const orders: OrderDetailDTO[] = orderDocs.map((orderDoc) => {
    const oid = String(orderDoc._id);
    const items = itemsByOrder.get(oid) ?? [];
    const oldGoldEntries = oldGoldByOrder.get(oid) ?? [];
    const oldGoldTola = oldGoldEntries.reduce((s, g) => s + g.gold_tola, 0);

    const rawMaker = orderDoc.maker_id as unknown as RawDoc | null;
    const maker =
      rawMaker && '_id' in rawMaker ? mapMaker(rawMaker) : null;

    return {
      ...mapOrder(orderDoc as unknown as RawDoc, customer, oldGoldTola, maker),
      items,
      old_gold_entries: oldGoldEntries,
    };
  });

  return {
    customer,
    summary: summarizeOrders(orders),
    orders,
  };
}

export async function listCustomersWithStats(
  search?: string
): Promise<CustomerSummaryDTO[]> {
  await connectDB();

  const match: Record<string, unknown> = {};
  if (search?.trim()) {
    const q = search.trim();
    const phoneQuery = normalizePhone(q).replace(/^\+/, '');
    match.$or = [
      { name: { $regex: q, $options: 'i' } },
      ...(phoneQuery
        ? [{ phone: { $regex: phoneQuery, $options: 'i' } }]
        : []),
    ];
  }

  const rows = await Customer.aggregate([
    ...(Object.keys(match).length > 0 ? [{ $match: match }] : []),
    {
      $lookup: {
        from: 'orders',
        let: { cid: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$customer_id', '$$cid'] },
                  { $ne: ['$status', 'cancelled'] },
                  { $ne: ['$status', 'quote_requested'] },
                ],
              },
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
              old_gold_tola: { $sum: '$old_gold_entries.gold_tola' },
            },
          },
        ],
        as: 'active_orders',
      },
    },
    {
      $addFields: {
        total_orders: { $size: '$active_orders' },
        total_gold_ordered_tola: { $sum: '$active_orders.total_gold_tola' },
        total_old_gold_given_tola: { $sum: '$active_orders.old_gold_tola' },
        total_order_value: { $sum: '$active_orders.total_amount' },
        total_remaining_balance: { $sum: '$active_orders.remaining_amount' },
        last_order_date: { $max: '$active_orders.order_date' },
      },
    },
    { $sort: { last_order_date: -1, created_at: -1 } },
    { $limit: 100 },
  ]);

  return rows.map((row) => {
    const activeOrders = Array.isArray(row.active_orders)
      ? row.active_orders
      : [];
    let totalOrderValue = 0;
    let totalRemainingBalance = 0;
    for (const o of activeOrders) {
      const { grand_total, remaining_due } = calculateOrderFinalAmounts({
        gold_price: Number(o.total_gold_price ?? 0),
        making_charge: Number(o.total_making_charge ?? 0),
        advance_amount: Number(o.advance_amount ?? 0),
        total_old_gold_value: Number(o.total_old_gold_value ?? 0),
      });
      totalOrderValue += grand_total;
      totalRemainingBalance += remaining_due;
    }
    return {
      id: String(row._id),
      name: String(row.name),
      phone: String(row.phone),
      created_at: isoStr(row.created_at),
      total_orders: Number(row.total_orders ?? 0),
      total_gold_ordered_tola: roundTola(
        Number(row.total_gold_ordered_tola ?? 0)
      ),
      total_old_gold_given_tola: roundTola(
        Number(row.total_old_gold_given_tola ?? 0)
      ),
      total_order_value: roundCurrency(totalOrderValue),
      total_remaining_balance: roundCurrency(totalRemainingBalance),
      last_order_date: nullableIsoStr(row.last_order_date),
    };
  });
}

export async function getDailyGoldDemandReport(params?: {
  from?: string;
  to?: string;
}): Promise<DailyReportResponse> {
  await connectDB();

  const baseMatch: Record<string, unknown> = {
    status: { $nin: ['cancelled', 'quote_requested'] },
  };

  if (params?.from || params?.to) {
    const range: Record<string, Date> = {};
    if (params.from) {
      const d = new Date(`${params.from}T00:00:00.000Z`);
      range.$gte = new Date(d.getTime() - 24 * 60 * 60 * 1000);
    }
    if (params.to) {
      const d = new Date(`${params.to}T23:59:59.999Z`);
      range.$lte = new Date(d.getTime() + 24 * 60 * 60 * 1000);
    }
    baseMatch.order_date = range;
  }

  const pipeline: mongoose.PipelineStage[] = [
    { $match: baseMatch },
    {
      $addFields: {
        local_date: {
          $dateToString: {
            format: '%Y-%m-%d',
            date: '$order_date',
            timezone: SHOP_CONFIG.timezone,
          },
        },
      },
    },
  ];

  const dateFilter: Record<string, string> = {};
  if (params?.from) dateFilter.$gte = params.from;
  if (params?.to) dateFilter.$lte = params.to;
  if (Object.keys(dateFilter).length > 0) {
    pipeline.push({ $match: { local_date: dateFilter } });
  }

  pipeline.push(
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
        _id: '$local_date',
        order_count: { $sum: 1 },
        total_pieces: { $sum: '$total_pieces' },
        requested_gold_tola: { $sum: '$total_gold_tola' },
        old_gold_received_tola: { $sum: '$order_old_gold_tola' },
        total_order_value: { $sum: '$total_amount' },
        total_gold_price: { $sum: '$total_gold_price' },
        total_making_charge: { $sum: '$total_making_charge' },
        total_advance_paid: { $sum: '$advance_amount' },
        total_old_gold_credit: { $sum: '$total_old_gold_value' },
        total_remaining_balance: { $sum: '$remaining_amount' },
      },
    },
    { $sort: { _id: -1 } }
  );

  const grouped = await Order.aggregate(pipeline);

  const days: DailyGoldReportRow[] = grouped.map((row) => {
    const requested = roundTola(Number(row.requested_gold_tola ?? 0));
    const oldGold = roundTola(Number(row.old_gold_received_tola ?? 0));
    return {
      date: String(row._id),
      order_count: Number(row.order_count ?? 0),
      total_pieces: Number(row.total_pieces ?? 0),
      requested_gold_tola: requested,
      old_gold_received_tola: oldGold,
      net_gold_needed_tola: roundTola(requested - oldGold),
      total_order_value: roundCurrency(Number(row.total_order_value ?? 0)),
      total_advance_paid: roundCurrency(Number(row.total_advance_paid ?? 0)),
      total_old_gold_credit: roundCurrency(
        Number(row.total_old_gold_credit ?? 0)
      ),
      total_remaining_balance: roundCurrency(
        Number(row.total_remaining_balance ?? 0)
      ),
    };
  });

  // Also compute all-time shop summary across all priced, non-cancelled orders
  const [shopAgg] = await Order.aggregate([
    { $match: { status: { $nin: ['cancelled', 'quote_requested'] } } },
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
        _id: null,
        total_orders: { $sum: 1 },
        total_pieces: { $sum: '$total_pieces' },
        total_gold_ordered_tola: { $sum: '$total_gold_tola' },
        total_old_gold_given_tola: { $sum: '$order_old_gold_tola' },
        total_order_value: { $sum: '$total_amount' },
        total_gold_price: { $sum: '$total_gold_price' },
        total_making_charge: { $sum: '$total_making_charge' },
        total_advance_paid: { $sum: '$advance_amount' },
        total_old_gold_credit: { $sum: '$total_old_gold_value' },
        total_remaining_balance: { $sum: '$remaining_amount' },
      },
    },
  ]);

  const ordered = roundTola(Number(shopAgg?.total_gold_ordered_tola ?? 0));
  const oldGold = roundTola(Number(shopAgg?.total_old_gold_given_tola ?? 0));
  const shopAdvancePaid = roundCurrency(Number(shopAgg?.total_advance_paid ?? 0));
  const shopOldGoldCredit = roundCurrency(
    Number(shopAgg?.total_old_gold_credit ?? 0)
  );
  const { grand_total: shopGrandTotal, remaining_due: shopRemainingDue } =
    calculateOrderFinalAmounts({
      gold_price: Number(shopAgg?.total_gold_price ?? 0),
      making_charge: Number(shopAgg?.total_making_charge ?? 0),
      advance_amount: shopAdvancePaid,
      total_old_gold_value: shopOldGoldCredit,
    });

  const shopSummary: CumulativeSummaryDTO = {
    total_orders: Number(shopAgg?.total_orders ?? 0),
    total_pieces: Number(shopAgg?.total_pieces ?? 0),
    total_gold_ordered_tola: ordered,
    total_old_gold_given_tola: oldGold,
    net_gold_needed_tola: roundTola(ordered - oldGold),
    total_order_value: shopGrandTotal,
    total_making_charge: roundCurrency(
      Number(shopAgg?.total_making_charge ?? 0)
    ),
    total_advance_paid: shopAdvancePaid,
    total_old_gold_credit: shopOldGoldCredit,
    total_remaining_balance: shopRemainingDue,
  };

  return { days, shopSummary };
}

export function getTodayDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export async function getShopReportsData(params?: {
  from?: string;
  to?: string;
}): Promise<FullShopReportResponse> {
  await connectDB();

  const preMatch: Record<string, unknown> = {};
  if (params?.from || params?.to) {
    const range: Record<string, Date> = {};
    if (params.from) {
      const d = new Date(`${params.from}T00:00:00.000Z`);
      range.$gte = new Date(d.getTime() - 24 * 60 * 60 * 1000);
    }
    if (params.to) {
      const d = new Date(`${params.to}T23:59:59.999Z`);
      range.$lte = new Date(d.getTime() + 24 * 60 * 60 * 1000);
    }
    preMatch.order_date = range;
  }

  const pipeline: mongoose.PipelineStage[] = [];
  if (Object.keys(preMatch).length > 0) {
    pipeline.push({ $match: preMatch });
  }

  pipeline.push({
    $addFields: {
      local_date: {
        $dateToString: {
          format: '%Y-%m-%d',
          date: '$order_date',
          timezone: SHOP_CONFIG.timezone,
        },
      },
    },
  });

  const dateFilter: Record<string, string> = {};
  if (params?.from) dateFilter.$gte = params.from;
  if (params?.to) dateFilter.$lte = params.to;
  if (Object.keys(dateFilter).length > 0) {
    pipeline.push({ $match: { local_date: dateFilter } });
  }

  pipeline.push(
    { $sort: { order_date: -1, created_at: -1 } },
    {
      $lookup: {
        from: 'customers',
        localField: 'customer_id',
        foreignField: '_id',
        as: 'customer_doc',
      },
    },
    {
      $lookup: {
        from: 'makers',
        localField: 'maker_id',
        foreignField: '_id',
        as: 'maker_doc',
      },
    },
    {
      $lookup: {
        from: 'makers',
        localField: 'maker_id',
        foreignField: '_id',
        as: 'maker_doc',
      },
    },
    {
      $lookup: {
        from: 'order_items',
        localField: '_id',
        foreignField: 'order_id',
        as: 'items',
      },
    },
    {
      $lookup: {
        from: 'old_gold',
        localField: '_id',
        foreignField: 'order_id',
        as: 'old_gold_entries',
      },
    }
  );

  const allRows = await Order.aggregate(pipeline);

  let quote_requests_count = 0;
  let cancelled_orders_count = 0;

  const statusMap = new Map<OrderStatus, StatusBreakdownRow>();
  const purityMap = new Map<number, { ordered: number; oldGold: number }>();
  const dayMap = new Map<
    string,
    {
      order_count: number;
      total_pieces: number;
      requested_gold_tola: number;
      old_gold_received_tola: number;
      total_order_value: number;
      total_advance_paid: number;
      total_old_gold_credit: number;
      total_remaining_balance: number;
    }
  >();

  const orders: ReportOrderRowDTO[] = [];

  let total_pieces = 0;
  let total_gold_ordered_tola = 0;
  let total_old_gold_given_tola = 0;
  let total_gold_price = 0;
  let total_making_charge = 0;
  let total_order_value = 0;
  let total_advance_paid = 0;
  let total_old_gold_credit = 0;
  let total_remaining_balance = 0;
  let unpaid_orders_count = 0;
  let old_gold_entries_count = 0;
  let old_gold_depreciation_sum = 0;

  for (const row of allRows) {
    const status = row.status as OrderStatus;
    if (status === 'quote_requested') {
      quote_requests_count += 1;
      continue;
    }
    if (status === 'cancelled') {
      cancelled_orders_count += 1;
      continue;
    }

    const rawCustomer = Array.isArray(row.customer_doc)
      ? row.customer_doc[0]
      : null;
    const customerName = rawCustomer?.name ? String(rawCustomer.name) : 'Customer';
    const customerPhone = rawCustomer?.phone ? String(rawCustomer.phone) : '';
    const rawMaker = Array.isArray(row.maker_doc) ? row.maker_doc[0] : null;
    const makerName = rawMaker?.name ? String(rawMaker.name) : null;

    const itemsList = Array.isArray(row.items) ? row.items : [];
    const oldGoldList = Array.isArray(row.old_gold_entries)
      ? row.old_gold_entries
      : [];

    let orderOldGoldTola = 0;
    for (const og of oldGoldList) {
      const ogTola = Number(og.gold_tola ?? 0);
      orderOldGoldTola += ogTola;
      old_gold_entries_count += 1;
      old_gold_depreciation_sum += Number(og.depreciation_percentage ?? 0);

      const ogPurity = Number(og.purity ?? 0);
      if (ogPurity > 0) {
        const entry = purityMap.get(ogPurity) ?? { ordered: 0, oldGold: 0 };
        entry.oldGold += ogTola;
        purityMap.set(ogPurity, entry);
      }
    }

    const itemNames: string[] = [];
    const puritySet = new Set<string>();
    for (const item of itemsList) {
      const qty = Number(item.quantity ?? 1);
      itemNames.push(`${String(item.item_name ?? 'Item')} (${qty})`);
      const p = Number(item.purity ?? 0);
      if (p > 0) {
        puritySet.add(formatPurity(p));
        const entry = purityMap.get(p) ?? { ordered: 0, oldGold: 0 };
        entry.ordered += Number(item.gold_tola ?? 0);
        purityMap.set(p, entry);
      }
    }

    const orderGoldTola = roundTola(Number(row.total_gold_tola ?? 0));
    orderOldGoldTola = roundTola(orderOldGoldTola);
    const orderNetGold = roundTola(orderGoldTola - orderOldGoldTola);
    const orderGoldPrice = roundCurrency(Number(row.total_gold_price ?? 0));
    const orderMaking = roundCurrency(Number(row.total_making_charge ?? 0));
    const orderAdvance = roundCurrency(Number(row.advance_amount ?? 0));
    const orderOldGoldValue = roundCurrency(Number(row.total_old_gold_value ?? 0));
    const orderSettled = roundCurrency(orderAdvance + orderOldGoldValue);
    const { grand_total: orderTotal, remaining_due: orderRemaining } =
      calculateOrderFinalAmounts({
        gold_price: orderGoldPrice,
        making_charge: orderMaking,
        advance_amount: orderAdvance,
        total_old_gold_value: orderOldGoldValue,
      });
    const orderPieces = Number(row.total_pieces ?? 0);
    const localDate = String(row.local_date ?? '');

    total_pieces += orderPieces;
    total_gold_ordered_tola += orderGoldTola;
    total_old_gold_given_tola += orderOldGoldTola;
    total_gold_price += orderGoldPrice;
    total_making_charge += orderMaking;
    total_order_value += orderTotal;
    total_advance_paid += orderAdvance;
    total_old_gold_credit += orderOldGoldValue;
    total_remaining_balance += orderRemaining;
    if (orderRemaining > 0) unpaid_orders_count += 1;

    const statusEntry = statusMap.get(status) ?? {
      status,
      count: 0,
      total_amount: 0,
      total_gold_tola: 0,
    };
    statusEntry.count += 1;
    statusEntry.total_amount = roundCurrency(statusEntry.total_amount + orderTotal);
    statusEntry.total_gold_tola = roundTola(
      statusEntry.total_gold_tola + orderGoldTola
    );
    statusMap.set(status, statusEntry);

    const dayEntry = dayMap.get(localDate) ?? {
      order_count: 0,
      total_pieces: 0,
      requested_gold_tola: 0,
      old_gold_received_tola: 0,
      total_order_value: 0,
      total_advance_paid: 0,
      total_old_gold_credit: 0,
      total_remaining_balance: 0,
    };
    dayEntry.order_count += 1;
    dayEntry.total_pieces += orderPieces;
    dayEntry.requested_gold_tola += orderGoldTola;
    dayEntry.old_gold_received_tola += orderOldGoldTola;
    dayEntry.total_order_value += orderTotal;
    dayEntry.total_advance_paid += orderAdvance;
    dayEntry.total_old_gold_credit += orderOldGoldValue;
    dayEntry.total_remaining_balance += orderRemaining;
    dayMap.set(localDate, dayEntry);

    orders.push({
      id: String(row._id),
      order_date: isoStr(row.order_date),
      local_date: localDate,
      customer_name: customerName,
      customer_phone: customerPhone,
      maker_name: makerName,
      items_summary: itemNames.join(', ') || '—',
      purities_summary: Array.from(puritySet).join(', ') || '—',
      total_pieces: orderPieces,
      total_gold_tola: orderGoldTola,
      old_gold_tola: orderOldGoldTola,
      net_gold_tola: orderNetGold,
      total_gold_price: orderGoldPrice,
      total_making_charge: orderMaking,
      total_amount: orderTotal,
      advance_amount: orderAdvance,
      total_old_gold_value: orderOldGoldValue,
      total_settled: orderSettled,
      remaining_amount: orderRemaining,
      status,
    });
  }

  total_gold_ordered_tola = roundTola(total_gold_ordered_tola);
  total_old_gold_given_tola = roundTola(total_old_gold_given_tola);
  total_order_value = roundCurrency(total_order_value);
  total_advance_paid = roundCurrency(total_advance_paid);
  total_old_gold_credit = roundCurrency(total_old_gold_credit);
  const total_settled = roundCurrency(total_advance_paid + total_old_gold_credit);
  total_remaining_balance = roundCurrency(total_remaining_balance);

  const summary: ShopReportSummaryDTO = {
    total_orders: orders.length,
    total_pieces,
    total_gold_ordered_tola,
    total_old_gold_given_tola,
    net_gold_needed_tola: roundTola(
      total_gold_ordered_tola - total_old_gold_given_tola
    ),
    total_gold_price: roundCurrency(total_gold_price),
    total_making_charge: roundCurrency(total_making_charge),
    total_order_value,
    total_advance_paid,
    total_old_gold_credit,
    total_settled,
    total_remaining_balance,
    collection_rate_pct:
      total_order_value > 0
        ? Math.min(100, Math.round((total_settled / total_order_value) * 1000) / 10)
        : 0,
    unpaid_orders_count,
    avg_order_value:
      orders.length > 0 ? roundCurrency(total_order_value / orders.length) : 0,
    old_gold_entries_count,
    avg_old_gold_depreciation_pct:
      old_gold_entries_count > 0
        ? Math.round((old_gold_depreciation_sum / old_gold_entries_count) * 10) / 10
        : 0,
    quote_requests_count,
    cancelled_orders_count,
  };

  const days: DailyGoldReportRow[] = Array.from(dayMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, d]) => {
      const req = roundTola(d.requested_gold_tola);
      const old = roundTola(d.old_gold_received_tola);
      return {
        date,
        order_count: d.order_count,
        total_pieces: d.total_pieces,
        requested_gold_tola: req,
        old_gold_received_tola: old,
        net_gold_needed_tola: roundTola(req - old),
        total_order_value: roundCurrency(d.total_order_value),
        total_advance_paid: roundCurrency(d.total_advance_paid),
        total_old_gold_credit: roundCurrency(d.total_old_gold_credit),
        total_remaining_balance: roundCurrency(d.total_remaining_balance),
      };
    });

  const purityBreakdown: PurityBreakdownRow[] = Array.from(purityMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([purity, val]) => ({
      purity,
      label: formatPurity(purity),
      ordered_gold_tola: roundTola(val.ordered),
      old_gold_tola: roundTola(val.oldGold),
    }));

  const statusBreakdown = Array.from(statusMap.values());

  return {
    from: params?.from ?? null,
    to: params?.to ?? null,
    summary,
    days,
    orders,
    purityBreakdown,
    statusBreakdown,
  };
}

export async function listMakers(): Promise<MakerDTO[]> {
  await connectDB();
  const docs = await Maker.find().sort({ name: 1 }).lean();
  return docs.map((d) => mapMaker(d as unknown as RawDoc));
}

export async function createMaker(input: CreateMakerInput): Promise<MakerDTO> {
  await connectDB();
  const phone = normalizePhone(input.phone);
  const existing = await Maker.findOne({ phone }).lean();
  if (existing) {
    throw new AppError(
      'A maker with this phone number already exists.',
      409,
      'DUPLICATE_MAKER_PHONE'
    );
  }
  const doc = await Maker.create({
    name: input.name.trim(),
    phone,
    address: (input.address ?? '').trim(),
  });
  return mapMaker(doc.toObject() as unknown as RawDoc);
}

export async function updateMaker(
  makerId: string,
  input: UpdateMakerInput
): Promise<MakerDTO | null> {
  if (!Types.ObjectId.isValid(makerId)) return null;
  await connectDB();

  const existing = await Maker.findById(makerId);
  if (!existing) return null;

  if (input.phone !== undefined) {
    const phone = normalizePhone(input.phone);
    const conflict = await Maker.findOne({
      phone,
      _id: { $ne: existing._id },
    }).lean();
    if (conflict) {
      throw new AppError(
        'Another maker with this phone number already exists.',
        409,
        'DUPLICATE_MAKER_PHONE'
      );
    }
    existing.phone = phone;
  }

  if (input.name !== undefined) {
    existing.name = input.name.trim();
  }
  if (input.address !== undefined) {
    existing.address = input.address.trim();
  }

  await existing.save();
  return mapMaker(existing.toObject() as unknown as RawDoc);
}

export async function deleteMaker(makerId: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(makerId)) return false;
  await connectDB();

  const assignedCount = await Order.countDocuments({ maker_id: makerId });
  if (assignedCount > 0) {
    throw new AppError(
      `Cannot delete maker: ${assignedCount} order(s) are currently or historically assigned to this maker.`,
      409,
      'MAKER_HAS_ORDERS'
    );
  }

  const deleted = await Maker.findByIdAndDelete(makerId);
  return Boolean(deleted);
}

export async function listMakersWithWorkload(): Promise<MakerWorkloadDTO[]> {
  await connectDB();
  const makers = await Maker.find().sort({ name: 1 }).lean();
  if (makers.length === 0) return [];

  const makerIds = makers.map((m) => m._id);
  const orderDocs = await Order.find({
    maker_id: { $in: makerIds },
    status: { $ne: 'cancelled' },
  })
    .populate('customer_id')
    .sort({ expected_delivery_date: 1, order_date: -1 })
    .lean();

  const orderIds = orderDocs.map((o) => o._id);
  const itemDocs =
    orderIds.length > 0
      ? await OrderItem.find({ order_id: { $in: orderIds } }).lean()
      : [];

  const itemsByOrder = new Map<
    string,
    MakerOrderAssignmentDTO['items']
  >();
  for (const item of itemDocs) {
    const oid = String(item.order_id);
    const list = itemsByOrder.get(oid) ?? [];
    list.push({
      id: String(item._id),
      item_name: String(item.item_name),
      quantity: Number(item.quantity),
      gold_tola: Number(item.gold_tola),
      purity: Number(item.purity),
    });
    itemsByOrder.set(oid, list);
  }

  const activeByMaker = new Map<string, MakerOrderAssignmentDTO[]>();
  const completedByMaker = new Map<string, MakerOrderAssignmentDTO[]>();

  for (const orderDoc of orderDocs) {
    const mid = String(orderDoc.maker_id);
    const oid = String(orderDoc._id);
    const rawCust = orderDoc.customer_id as unknown as RawDoc | null;
    const assignment: MakerOrderAssignmentDTO = {
      id: oid,
      order_date: isoStr(orderDoc.order_date),
      expected_delivery_date: nullableIsoStr(orderDoc.expected_delivery_date),
      status: orderDoc.status as OrderStatus,
      total_gold_tola: roundTola(Number(orderDoc.total_gold_tola ?? 0)),
      total_pieces: Number(orderDoc.total_pieces ?? 0),
      customer_name: rawCust?.name ? String(rawCust.name) : 'Customer',
      customer_phone: rawCust?.phone ? String(rawCust.phone) : '',
      items: itemsByOrder.get(oid) ?? [],
    };

    if (orderDoc.status === 'with_maker' || orderDoc.status === 'pending') {
      const list = activeByMaker.get(mid) ?? [];
      list.push(assignment);
      activeByMaker.set(mid, list);
    } else if (orderDoc.status === 'ready' || orderDoc.status === 'delivered') {
      const list = completedByMaker.get(mid) ?? [];
      list.push(assignment);
      completedByMaker.set(mid, list);
    }
  }

  return makers.map((m) => {
    const mid = String(m._id);
    const activeOrders = activeByMaker.get(mid) ?? [];
    const completedOrders = completedByMaker.get(mid) ?? [];
    const activeGoldTola = roundTola(
      activeOrders.reduce((s, o) => s + o.total_gold_tola, 0)
    );
    const activePieces = activeOrders.reduce((s, o) => s + o.total_pieces, 0);

    return {
      ...mapMaker(m as unknown as RawDoc),
      active_orders_count: activeOrders.length,
      completed_orders_count: completedOrders.length,
      active_gold_tola: activeGoldTola,
      active_pieces: activePieces,
      active_orders: activeOrders,
      completed_orders: completedOrders,
    };
  });
}

export async function listCatalogItems(filters?: {
  type?: string;
  search?: string;
}): Promise<CatalogItemDTO[]> {
  await connectDB();

  const query: Record<string, unknown> = {};
  if (filters?.type && filters.type.trim() !== '' && filters.type !== 'all') {
    query.type = filters.type.trim();
  }
  if (filters?.search && filters.search.trim() !== '') {
    const escaped = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { type: { $regex: escaped, $options: 'i' } },
    ];
  }

  const docs = await CatalogItem.find(query)
    .sort({ created_at: -1, name: 1 })
    .lean();

  return docs.map((doc) => mapCatalogItem(doc as unknown as RawDoc));
}

export async function getCatalogItemById(
  id: string
): Promise<CatalogItemDTO | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const doc = await CatalogItem.findById(id).lean();
  return doc ? mapCatalogItem(doc as unknown as RawDoc) : null;
}

export async function createCatalogItem(
  input: CreateCatalogItemInput
): Promise<CatalogItemDTO> {
  await connectDB();
  const doc = await CatalogItem.create({
    name: input.name.trim(),
    type: input.type.trim(),
    purity: input.purity,
    gold_tola: roundTola(input.gold_tola),
    making_charge_per_piece: roundCurrency(input.making_charge_per_piece),
    making_charge_per_tola: roundCurrency(input.making_charge_per_tola),
  });
  return mapCatalogItem(doc.toObject() as unknown as RawDoc);
}

export async function updateCatalogItem(
  id: string,
  input: UpdateCatalogItemInput
): Promise<CatalogItemDTO | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  await connectDB();

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.type !== undefined) updates.type = input.type.trim();
  if (input.purity !== undefined) updates.purity = input.purity;
  if (input.gold_tola !== undefined) updates.gold_tola = roundTola(input.gold_tola);
  if (input.making_charge_per_piece !== undefined) {
    updates.making_charge_per_piece = roundCurrency(input.making_charge_per_piece);
  }
  if (input.making_charge_per_tola !== undefined) {
    updates.making_charge_per_tola = roundCurrency(input.making_charge_per_tola);
  }

  const doc = await CatalogItem.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true }
  ).lean();

  return doc ? mapCatalogItem(doc as unknown as RawDoc) : null;
}

export async function deleteCatalogItem(id: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(id)) return false;
  await connectDB();
  const res = await CatalogItem.findByIdAndDelete(id).lean();
  return Boolean(res);
}

export async function createCatalogueOrder(
  customerId: string,
  input: CreateCatalogueOrderInput
): Promise<OrderDetailDTO> {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError('Invalid customer', 400, 'INVALID_CUSTOMER');
  }
  await connectDB();

  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new AppError('Customer not found', 404, 'NOT_FOUND');
  }

  const itemIds = input.items.map((i) => i.catalog_item_id);
  for (const id of itemIds) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid catalogue item ID', 400, 'INVALID_CATALOG_ITEM');
    }
  }

  const catalogDocs = await CatalogItem.find({ _id: { $in: itemIds } }).lean();
  const catalogById = new Map(
    catalogDocs.map((doc) => [String(doc._id), doc])
  );

  for (const id of itemIds) {
    if (!catalogById.has(id)) {
      throw new AppError(
        'One or more selected catalogue items were not found',
        404,
        'CATALOG_ITEM_NOT_FOUND'
      );
    }
  }

  const activeConstant = await Constant.findOne()
    .sort({ updated_at: -1 })
    .lean();
  const orderGoldRate =
    activeConstant && Number(activeConstant.gold_rate_per_tola) > 0
      ? roundCurrency(Number(activeConstant.gold_rate_per_tola))
      : 0;
  const hasLiveRate = orderGoldRate > 0;

  const computedItems = input.items.map((reqItem) => {
    const cat = catalogById.get(reqItem.catalog_item_id)!;
    const goldTola = roundTola(Number(cat.gold_tola) * reqItem.quantity);
    const perPiece = roundCurrency(Number(cat.making_charge_per_piece ?? 0));
    const perTola = roundCurrency(Number(cat.making_charge_per_tola ?? 0));

    const pricing = hasLiveRate
      ? calculateOrderItemPricing({
          quantity: reqItem.quantity,
          gold_tola: goldTola,
          gold_rate_per_tola: orderGoldRate,
          making_charge_per_piece: perPiece,
          making_charge_per_tola: perTola,
        })
      : { gold_amount: 0, total_making_charge: 0, total_amount: 0 };

    return {
      catalog_item_id: cat._id,
      item_name: String(cat.name),
      item_type: String(cat.type),
      quantity: reqItem.quantity,
      gold_tola: goldTola,
      purity: Number(cat.purity),
      gold_rate_per_tola: orderGoldRate,
      making_charge_per_piece: hasLiveRate ? perPiece : 0,
      making_charge_per_tola: hasLiveRate ? perTola : 0,
      ...pricing,
    };
  });

  const totals = calculateOrderTotals({
    items: computedItems,
    oldGoldEntries: [],
    advance_amount: 0,
  });

  const session = await mongoose.startSession();
  let createdOrderId = '';

  try {
    await session.withTransaction(async () => {
      const [orderDoc] = await Order.create(
        [
          {
            customer_id: customer._id,
            order_date: new Date(),
            gold_rate_per_tola: orderGoldRate,
            total_gold_tola: totals.total_gold_tola,
            total_pieces: totals.total_pieces,
            total_gold_price: totals.total_gold_price,
            total_making_charge: totals.total_making_charge,
            total_amount: totals.total_amount,
            advance_amount: 0,
            total_old_gold_value: 0,
            remaining_amount: totals.remaining_amount,
            expected_delivery_date: null,
            actual_delivery_date: null,
            status: hasLiveRate ? 'pending' : 'quote_requested',
            notes: input.notes.trim(),
          },
        ],
        { session }
      );

      await OrderItem.insertMany(
        computedItems.map((item) => ({
          order_id: orderDoc._id,
          ...item,
        })),
        { session }
      );

      createdOrderId = String(orderDoc._id);
    });
  } finally {
    await session.endSession();
  }

  const detail = await getOrderDetail(createdOrderId);
  if (!detail) {
    throw new AppError('Catalogue order creation failed unexpectedly', 500);
  }
  return detail;
}

export {
  createEmployee,
  deleteEmployee,
  getShopInquiryThreadDetail,
  getUserInquiryThread,
  listEmployees,
  listShopInquiryThreads,
  sendCustomerInquiryMessage,
  sendShopInquiryReply,
  updateEmployee,
  updateShopInquiryThread,
} from './inquiry-queries';
