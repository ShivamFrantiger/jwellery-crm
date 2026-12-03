import mongoose, { Types } from 'mongoose';
import {
  CatalogItem,
  Customer,
  Employee,
  InquiryMessage,
  InquiryThread,
  type ICatalogItemSnapshot,
  type InquiryThreadStatus,
} from '@/models';
import { AppError } from './api-response';
import { SHOP_CONFIG } from './config';
import { connectDB } from './db';
import { selectNextEmployee } from './employee-assignment';
import { normalizePhone } from './pricing';
import type { StaffSessionPayload } from './session';
import type {
  CatalogItemSnapshotDTO,
  CustomerDTO,
  EmployeeDTO,
  EmployeeOverviewDTO,
  ShopInquiryMessageDTO,
  ShopInquiryThreadDetailDTO,
  ShopInquiryThreadSummaryDTO,
  UserInquiryMessageDTO,
  UserInquiryThreadDTO,
} from './types';
import type {
  CreateEmployeeInput,
  SendInquiryMessageInput,
  UpdateEmployeeInput,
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

function mapEmployee(doc: RawDoc): EmployeeDTO {
  return {
    id: idStr(doc._id),
    name: String(doc.name),
    phone: String(doc.phone),
    address: String(doc.address ?? ''),
    is_active: doc.is_active !== false,
    assigned_users_count: Number(doc.assigned_users_count ?? 0),
    last_assigned_at: nullableIsoStr(doc.last_assigned_at),
    created_at: isoStr(doc.created_at),
    updated_at: isoStr(doc.updated_at),
  };
}

function mapCatalogSnapshot(
  catalogItemId: unknown,
  snapshot: unknown
): CatalogItemSnapshotDTO | null {
  if (!snapshot || typeof snapshot !== 'object') return null;
  const s = snapshot as Record<string, unknown>;
  return {
    id: catalogItemId ? idStr(catalogItemId) : null,
    name: String(s.name ?? ''),
    type: String(s.type ?? ''),
    purity: Number(s.purity ?? 0),
    gold_tola: Number(s.gold_tola ?? 0),
  };
}

function mapUserMessage(doc: RawDoc): UserInquiryMessageDTO {
  return {
    id: idStr(doc._id),
    sender_role: doc.sender_role === 'customer' ? 'customer' : 'shop',
    body: String(doc.body),
    catalog_item: mapCatalogSnapshot(
      doc.catalog_item_id,
      doc.catalog_item_snapshot
    ),
    created_at: isoStr(doc.created_at),
  };
}

function mapShopMessage(
  doc: RawDoc,
  employeeNameById: Map<string, string>
): ShopInquiryMessageDTO {
  const empId = doc.sender_employee_id ? idStr(doc.sender_employee_id) : null;
  const senderRole = doc.sender_role === 'customer' ? 'customer' : 'employee';
  const empName =
    senderRole === 'employee'
      ? empId
        ? employeeNameById.get(empId) ?? 'Employee'
        : 'Shop Owner'
      : null;

  return {
    id: idStr(doc._id),
    thread_id: idStr(doc.thread_id),
    sender_role: senderRole,
    sender_employee_id: empId,
    sender_employee_name: empName,
    body: String(doc.body),
    catalog_item: mapCatalogSnapshot(
      doc.catalog_item_id,
      doc.catalog_item_snapshot
    ),
    created_at: isoStr(doc.created_at),
  };
}

function buildPreview(text: string, snapshot: ICatalogItemSnapshot | null): string {
  const trimmed = text.trim();
  const base = snapshot ? `[${snapshot.name}] ${trimmed}` : trimmed;
  return base.length > 120 ? `${base.slice(0, 117)}...` : base;
}

function assertStaffThreadAccess(
  threadEmployeeId: unknown,
  session: StaffSessionPayload
): void {
  if (session.role === 'admin') return;
  if (idStr(threadEmployeeId) !== session.employeeId) {
    throw new AppError(
      'You are not assigned to this customer inquiry.',
      403,
      'FORBIDDEN'
    );
  }
}

export async function listEmployees(): Promise<EmployeeOverviewDTO[]> {
  await connectDB();
  const employees = await Employee.find()
    .sort({ is_active: -1, name: 1 })
    .lean();

  if (employees.length === 0) return [];

  const threadStats = await InquiryThread.aggregate([
    {
      $group: {
        _id: '$employee_id',
        open_threads_count: {
          $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] },
        },
        unread_messages_count: { $sum: '$unread_by_employee' },
      },
    },
  ]);

  const statsByEmployeeId = new Map<
    string,
    { open_threads_count: number; unread_messages_count: number }
  >();
  for (const row of threadStats) {
    if (row._id) {
      statsByEmployeeId.set(String(row._id), {
        open_threads_count: Number(row.open_threads_count ?? 0),
        unread_messages_count: Number(row.unread_messages_count ?? 0),
      });
    }
  }

  return employees.map((emp) => {
    const base = mapEmployee(emp as unknown as RawDoc);
    const stats = statsByEmployeeId.get(base.id);
    return {
      ...base,
      open_threads_count: stats?.open_threads_count ?? 0,
      unread_messages_count: stats?.unread_messages_count ?? 0,
    };
  });
}

export async function createEmployee(
  input: CreateEmployeeInput
): Promise<EmployeeDTO> {
  await connectDB();
  const phone = normalizePhone(input.phone);
  const existing = await Employee.findOne({ phone }).lean();
  if (existing) {
    throw new AppError(
      'An employee with this mobile number already exists.',
      409,
      'DUPLICATE_EMPLOYEE_PHONE'
    );
  }

  const doc = await Employee.create({
    name: input.name.trim(),
    phone,
    address: (input.address ?? '').trim(),
    is_active: true,
    assigned_users_count: 0,
    last_assigned_at: null,
  });

  return mapEmployee(doc.toObject() as unknown as RawDoc);
}

export async function updateEmployee(
  employeeId: string,
  input: UpdateEmployeeInput
): Promise<EmployeeDTO | null> {
  if (!Types.ObjectId.isValid(employeeId)) return null;
  await connectDB();

  const existing = await Employee.findById(employeeId);
  if (!existing) return null;

  if (input.phone !== undefined) {
    const phone = normalizePhone(input.phone);
    const conflict = await Employee.findOne({
      phone,
      _id: { $ne: existing._id },
    }).lean();
    if (conflict) {
      throw new AppError(
        'Another employee with this mobile number already exists.',
        409,
        'DUPLICATE_EMPLOYEE_PHONE'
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
  if (input.is_active !== undefined) {
    existing.is_active = input.is_active;
  }

  await existing.save();
  return mapEmployee(existing.toObject() as unknown as RawDoc);
}

export async function deleteEmployee(employeeId: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(employeeId)) return false;
  await connectDB();

  const [assignedUsers, existingThreads] = await Promise.all([
    Customer.countDocuments({ assigned_employee_id: employeeId }),
    InquiryThread.countDocuments({ employee_id: employeeId }),
  ]);

  const linkedCount = Math.max(assignedUsers, existingThreads);
  if (linkedCount > 0) {
    throw new AppError(
      `Cannot delete employee: ${linkedCount} customer(s) are assigned to them. Deactivate the employee instead or reassign their inquiries first.`,
      409,
      'EMPLOYEE_HAS_ASSIGNED_USERS'
    );
  }

  const deleted = await Employee.findByIdAndDelete(employeeId);
  return Boolean(deleted);
}

export async function getUserInquiryThread(
  customerId: string,
  options?: { after?: string; markRead?: boolean }
): Promise<UserInquiryThreadDTO | null> {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError('Invalid customer', 400, 'INVALID_CUSTOMER');
  }
  await connectDB();

  const thread = await InquiryThread.findOne({ customer_id: customerId }).lean();
  if (!thread) return null;

  const messageFilter: Record<string, unknown> = { thread_id: thread._id };
  if (options?.after) {
    const afterDate = new Date(options.after);
    if (!Number.isNaN(afterDate.getTime())) {
      messageFilter.created_at = { $gt: afterDate };
    }
  }

  const messageDocs = await InquiryMessage.find(messageFilter)
    .sort({ created_at: 1 })
    .lean();

  if (options?.markRead && Number(thread.unread_by_customer ?? 0) > 0) {
    await InquiryThread.updateOne(
      { _id: thread._id },
      { $set: { unread_by_customer: 0 } }
    );
  }

  return {
    id: idStr(thread._id),
    shop_name: SHOP_CONFIG.shopName,
    status: thread.status as InquiryThreadStatus,
    last_message_at: isoStr(thread.last_message_at),
    unread_count: options?.markRead
      ? 0
      : Number(thread.unread_by_customer ?? 0),
    messages: messageDocs.map((m) => mapUserMessage(m as unknown as RawDoc)),
  };
}

export async function sendCustomerInquiryMessage(
  customerId: string,
  input: SendInquiryMessageInput
): Promise<{ thread: UserInquiryThreadDTO; message: UserInquiryMessageDTO }> {
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError('Invalid customer', 400, 'INVALID_CUSTOMER');
  }
  await connectDB();

  let catalogObjectId: Types.ObjectId | null = null;
  let catalogSnapshot: ICatalogItemSnapshot | null = null;

  if (input.catalog_item_id) {
    if (!Types.ObjectId.isValid(input.catalog_item_id)) {
      throw new AppError('Invalid catalogue item ID', 400, 'INVALID_CATALOG_ITEM');
    }
    const item = await CatalogItem.findById(input.catalog_item_id).lean();
    if (!item) {
      throw new AppError(
        'Selected catalogue item was not found.',
        404,
        'CATALOG_ITEM_NOT_FOUND'
      );
    }
    catalogObjectId = new Types.ObjectId(String(item._id));
    catalogSnapshot = {
      name: String(item.name),
      type: String(item.type),
      purity: Number(item.purity),
      gold_tola: Number(item.gold_tola),
    };
  }

  const session = await mongoose.startSession();
  let createdMessageDoc: RawDoc | null = null;

  try {
    await session.withTransaction(async () => {
      const customer = await Customer.findById(customerId).session(session);
      if (!customer) {
        throw new AppError('Customer account not found', 404, 'NOT_FOUND');
      }

      let assignedEmployeeId = customer.assigned_employee_id
        ? new Types.ObjectId(String(customer.assigned_employee_id))
        : null;

      if (assignedEmployeeId) {
        const existingEmp = await Employee.findById(assignedEmployeeId)
          .session(session)
          .lean();
        if (!existingEmp) {
          assignedEmployeeId = null;
          await Customer.updateOne(
            { _id: customer._id },
            { $set: { assigned_employee_id: null } },
            { session }
          );
        }
      }

      if (!assignedEmployeeId) {
        const activeCandidates = await Employee.find({ is_active: true })
          .sort({ assigned_users_count: 1, last_assigned_at: 1, _id: 1 })
          .session(session)
          .lean();

        const chosen = selectNextEmployee(
          activeCandidates.map((emp) => ({
            id: String(emp._id),
            is_active: emp.is_active !== false,
            assigned_users_count: Number(emp.assigned_users_count ?? 0),
            last_assigned_at: emp.last_assigned_at ?? null,
          }))
        );

        if (!chosen) {
          throw new AppError(
            'No shop representatives are currently available to take inquiries. Please check back later or place a direct order instead.',
            503,
            'NO_EMPLOYEES_AVAILABLE'
          );
        }

        const chosenObjectId = new Types.ObjectId(chosen.id);
        const claimed = await Customer.findOneAndUpdate(
          { _id: customer._id, assigned_employee_id: null },
          { $set: { assigned_employee_id: chosenObjectId } },
          { session, new: true }
        );

        if (claimed) {
          await Employee.updateOne(
            { _id: chosenObjectId },
            {
              $inc: { assigned_users_count: 1 },
              $set: { last_assigned_at: new Date() },
            },
            { session }
          );
          assignedEmployeeId = chosenObjectId;
        } else {
          const refreshed = await Customer.findById(customer._id)
            .session(session)
            .lean();
          assignedEmployeeId = refreshed?.assigned_employee_id
            ? new Types.ObjectId(String(refreshed.assigned_employee_id))
            : chosenObjectId;
        }
      }

      const now = new Date();
      const preview = buildPreview(input.body, catalogSnapshot);

      let thread = await InquiryThread.findOne({
        customer_id: customer._id,
      }).session(session);

      if (!thread) {
        const [createdThread] = await InquiryThread.create(
          [
            {
              customer_id: customer._id,
              employee_id: assignedEmployeeId,
              status: 'open',
              last_message_at: now,
              last_message_preview: preview,
              unread_by_customer: 0,
              unread_by_employee: 1,
            },
          ],
          { session }
        );
        thread = createdThread;
      } else {
        thread.employee_id = assignedEmployeeId;
        thread.status = 'open';
        thread.last_message_at = now;
        thread.last_message_preview = preview;
        thread.unread_by_employee = Number(thread.unread_by_employee ?? 0) + 1;
        await thread.save({ session });
      }

      const [msgDoc] = await InquiryMessage.create(
        [
          {
            thread_id: thread._id,
            sender_role: 'customer',
            sender_employee_id: null,
            body: input.body.trim(),
            catalog_item_id: catalogObjectId,
            catalog_item_snapshot: catalogSnapshot,
            created_at: now,
          },
        ],
        { session }
      );

      createdMessageDoc = msgDoc.toObject() as unknown as RawDoc;
    });
  } finally {
    await session.endSession();
  }

  const thread = await getUserInquiryThread(customerId, { markRead: true });
  if (!thread || !createdMessageDoc) {
    throw new AppError('Failed to send inquiry message', 500);
  }

  return {
    thread,
    message: mapUserMessage(createdMessageDoc),
  };
}

function mapThreadSummary(
  threadDoc: RawDoc,
  customerById: Map<string, CustomerDTO>,
  employeeById: Map<string, EmployeeDTO>
): ShopInquiryThreadSummaryDTO {
  const custId = idStr(threadDoc.customer_id);
  const empId = idStr(threadDoc.employee_id);
  const customer = customerById.get(custId) ?? {
    id: custId,
    name: 'Unknown Customer',
    phone: '',
    created_at: isoStr(threadDoc.created_at),
  };
  const emp = employeeById.get(empId);

  return {
    id: idStr(threadDoc._id),
    customer,
    employee: emp
      ? {
          id: emp.id,
          name: emp.name,
          phone: emp.phone,
          is_active: emp.is_active,
        }
      : null,
    status: threadDoc.status as InquiryThreadStatus,
    last_message_at: isoStr(threadDoc.last_message_at),
    last_message_preview: String(threadDoc.last_message_preview ?? ''),
    unread_by_employee: Number(threadDoc.unread_by_employee ?? 0),
    created_at: isoStr(threadDoc.created_at),
  };
}

export async function listShopInquiryThreads(
  session: StaffSessionPayload,
  filterEmployeeId?: string
): Promise<ShopInquiryThreadSummaryDTO[]> {
  await connectDB();

  const query: Record<string, unknown> = {};
  if (session.role === 'employee') {
    query.employee_id = new Types.ObjectId(session.employeeId);
  } else if (filterEmployeeId && Types.ObjectId.isValid(filterEmployeeId)) {
    query.employee_id = new Types.ObjectId(filterEmployeeId);
  }

  const threads = await InquiryThread.find(query)
    .sort({ last_message_at: -1 })
    .lean();

  if (threads.length === 0) return [];

  const customerIds = Array.from(new Set(threads.map((t) => String(t.customer_id))));
  const employeeIds = Array.from(new Set(threads.map((t) => String(t.employee_id))));

  const [customerDocs, employeeDocs] = await Promise.all([
    Customer.find({ _id: { $in: customerIds } }).lean(),
    Employee.find({ _id: { $in: employeeIds } }).lean(),
  ]);

  const customerById = new Map<string, CustomerDTO>(
    customerDocs.map((c) => [
      String(c._id),
      {
        id: String(c._id),
        name: String(c.name),
        phone: String(c.phone),
        created_at: isoStr(c.created_at),
      },
    ])
  );
  const employeeById = new Map<string, EmployeeDTO>(
    employeeDocs.map((e) => [String(e._id), mapEmployee(e as unknown as RawDoc)])
  );

  return threads.map((t) =>
    mapThreadSummary(t as unknown as RawDoc, customerById, employeeById)
  );
}

export async function getShopInquiryThreadDetail(
  threadId: string,
  session: StaffSessionPayload,
  options?: { after?: string; markRead?: boolean }
): Promise<ShopInquiryThreadDetailDTO | null> {
  if (!Types.ObjectId.isValid(threadId)) return null;
  await connectDB();

  const thread = await InquiryThread.findById(threadId).lean();
  if (!thread) return null;

  assertStaffThreadAccess(thread.employee_id, session);

  const [customerDoc, employeeDocs] = await Promise.all([
    Customer.findById(thread.customer_id).lean(),
    Employee.find().lean(),
  ]);

  const customerById = new Map<string, CustomerDTO>();
  if (customerDoc) {
    customerById.set(String(customerDoc._id), {
      id: String(customerDoc._id),
      name: String(customerDoc.name),
      phone: String(customerDoc.phone),
      created_at: isoStr(customerDoc.created_at),
    });
  }

  const employeeById = new Map<string, EmployeeDTO>();
  const employeeNameById = new Map<string, string>();
  for (const e of employeeDocs) {
    const mapped = mapEmployee(e as unknown as RawDoc);
    employeeById.set(mapped.id, mapped);
    employeeNameById.set(mapped.id, mapped.name);
  }

  const messageFilter: Record<string, unknown> = { thread_id: thread._id };
  if (options?.after) {
    const afterDate = new Date(options.after);
    if (!Number.isNaN(afterDate.getTime())) {
      messageFilter.created_at = { $gt: afterDate };
    }
  }

  const messageDocs = await InquiryMessage.find(messageFilter)
    .sort({ created_at: 1 })
    .lean();

  if (options?.markRead && Number(thread.unread_by_employee ?? 0) > 0) {
    await InquiryThread.updateOne(
      { _id: thread._id },
      { $set: { unread_by_employee: 0 } }
    );
  }

  const summary = mapThreadSummary(
    thread as unknown as RawDoc,
    customerById,
    employeeById
  );

  return {
    ...summary,
    unread_by_employee: options?.markRead ? 0 : summary.unread_by_employee,
    messages: messageDocs.map((m) =>
      mapShopMessage(m as unknown as RawDoc, employeeNameById)
    ),
  };
}

export async function sendShopInquiryReply(
  threadId: string,
  session: StaffSessionPayload,
  body: string
): Promise<{
  thread: ShopInquiryThreadDetailDTO;
  message: ShopInquiryMessageDTO;
}> {
  if (!Types.ObjectId.isValid(threadId)) {
    throw new AppError('Invalid inquiry thread ID', 400, 'INVALID_ID');
  }
  await connectDB();

  const thread = await InquiryThread.findById(threadId);
  if (!thread) {
    throw new AppError('Inquiry thread not found', 404, 'NOT_FOUND');
  }

  assertStaffThreadAccess(thread.employee_id, session);

  const now = new Date();
  const trimmed = body.trim();
  const preview = buildPreview(trimmed, null);
  const senderEmployeeId =
    session.role === 'employee'
      ? new Types.ObjectId(session.employeeId)
      : null;

  const msgDoc = await InquiryMessage.create({
    thread_id: thread._id,
    sender_role: 'employee',
    sender_employee_id: senderEmployeeId,
    body: trimmed,
    catalog_item_id: null,
    catalog_item_snapshot: null,
    created_at: now,
  });

  thread.last_message_at = now;
  thread.last_message_preview = preview;
  thread.unread_by_customer = Number(thread.unread_by_customer ?? 0) + 1;
  thread.unread_by_employee = 0;
  await thread.save();

  const detail = await getShopInquiryThreadDetail(threadId, session, {
    markRead: true,
  });
  if (!detail) {
    throw new AppError('Failed to load inquiry thread', 500);
  }

  const empNameById = new Map<string, string>();
  if (session.role === 'employee') {
    empNameById.set(session.employeeId, session.name);
  }

  return {
    thread: detail,
    message: mapShopMessage(msgDoc.toObject() as unknown as RawDoc, empNameById),
  };
}

export async function updateShopInquiryThread(
  threadId: string,
  session: StaffSessionPayload,
  input: { status?: InquiryThreadStatus; employee_id?: string }
): Promise<ShopInquiryThreadDetailDTO> {
  if (!Types.ObjectId.isValid(threadId)) {
    throw new AppError('Invalid inquiry thread ID', 400, 'INVALID_ID');
  }
  await connectDB();

  const thread = await InquiryThread.findById(threadId);
  if (!thread) {
    throw new AppError('Inquiry thread not found', 404, 'NOT_FOUND');
  }

  assertStaffThreadAccess(thread.employee_id, session);

  if (input.employee_id !== undefined) {
    if (session.role !== 'admin') {
      throw new AppError(
        'Only the shop owner can reassign customer inquiries.',
        403,
        'FORBIDDEN'
      );
    }
    if (!Types.ObjectId.isValid(input.employee_id)) {
      throw new AppError('Invalid employee ID', 400, 'INVALID_EMPLOYEE');
    }

    const newEmployee = await Employee.findById(input.employee_id);
    if (!newEmployee) {
      throw new AppError('Target employee not found', 404, 'NOT_FOUND');
    }
    if (!newEmployee.is_active) {
      throw new AppError(
        'Cannot assign inquiries to a deactivated employee.',
        400,
        'EMPLOYEE_INACTIVE'
      );
    }

    const oldEmployeeId = String(thread.employee_id);
    const newEmployeeId = String(newEmployee._id);

    if (oldEmployeeId !== newEmployeeId) {
      const dbSession = await mongoose.startSession();
      try {
        await dbSession.withTransaction(async () => {
          await Customer.updateOne(
            { _id: thread.customer_id },
            { $set: { assigned_employee_id: newEmployee._id } },
            { session: dbSession }
          );
          await InquiryThread.updateOne(
            { _id: thread._id },
            {
              $set: {
                employee_id: newEmployee._id,
                ...(input.status ? { status: input.status } : {}),
              },
            },
            { session: dbSession }
          );
          await Employee.updateOne(
            { _id: thread.employee_id, assigned_users_count: { $gt: 0 } },
            { $inc: { assigned_users_count: -1 } },
            { session: dbSession }
          );
          await Employee.updateOne(
            { _id: newEmployee._id },
            {
              $inc: { assigned_users_count: 1 },
              $set: { last_assigned_at: new Date() },
            },
            { session: dbSession }
          );
        });
      } finally {
        await dbSession.endSession();
      }
    } else if (input.status) {
      thread.status = input.status;
      await thread.save();
    }
  } else if (input.status) {
    thread.status = input.status;
    await thread.save();
  }

  const updated = await getShopInquiryThreadDetail(threadId, session);
  if (!updated) {
    throw new AppError('Failed to load updated inquiry thread', 500);
  }
  return updated;
}
