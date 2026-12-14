import "server-only";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";

const MAX_ADDRESSES_PER_USER = 10;

export function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    phone: user.phone ?? null,
    createdAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : user.createdAt,
  };
}

export function toAccountOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    addressLine1: order.addressLine1,
    addressLine2: order.addressLine2 ?? null,
    city: order.city,
    state: order.state,
    postalCode: order.postalCode,
    country: order.country,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    shippingAmount: order.shippingAmount,
    taxAmount: order.taxAmount,
    totalAmount: order.totalAmount,
    couponCode: order.couponCode ?? null,
    currency: order.currency,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      slug: item.product?.slug ?? null,
      name: item.productName,
      image: item.productImage,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      isActive: item.product?.isActive ?? false,
    })),
  };
}

export async function updateUserProfile(userId, { name, phone }) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      name,
      ...(phone !== undefined ? { phone } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      phone: true,
      createdAt: true,
    },
  });
  return toPublicUser(user);
}

export async function listUserAddresses(userId) {
  return prisma.userAddress.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
}

export async function createUserAddress(userId, input) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.userAddress.count({ where: { userId } });
    if (count >= MAX_ADDRESSES_PER_USER) {
      throw new HttpError(400, `You can save up to ${MAX_ADDRESSES_PER_USER} delivery addresses.`);
    }

    const shouldBeDefault = input.isDefault || count === 0;
    if (shouldBeDefault) {
      await tx.userAddress.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    }

    return tx.userAddress.create({
      data: {
        userId,
        label: input.label,
        fullName: input.fullName,
        phone: input.phone,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 ?? null,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        isDefault: shouldBeDefault,
      },
    });
  });
}

export async function updateUserAddress(userId, addressId, input) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.userAddress.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw new HttpError(404, "Address not found");

    if (input.isDefault) {
      await tx.userAddress.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    }

    return tx.userAddress.update({
      where: { id: addressId },
      data: {
        label: input.label,
        fullName: input.fullName,
        phone: input.phone,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 ?? null,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        country: input.country,
        isDefault: input.isDefault ?? existing.isDefault,
      },
    });
  });
}

export async function deleteUserAddress(userId, addressId) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.userAddress.findFirst({ where: { id: addressId, userId } });
    if (!existing) throw new HttpError(404, "Address not found");

    await tx.userAddress.delete({ where: { id: addressId } });

    if (existing.isDefault) {
      const next = await tx.userAddress.findFirst({
        where: { userId },
        orderBy: { updatedAt: "desc" },
      });
      if (next) {
        await tx.userAddress.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    }
  });
}

/** Saves a checkout delivery address if the user doesn't already have an identical one saved. */
export async function saveCheckoutAddressIfNew(userId, customer) {
  try {
    const existing = await prisma.userAddress.findMany({ where: { userId } });
    if (existing.length >= MAX_ADDRESSES_PER_USER) return;

    const duplicate = existing.find(
      (a) =>
        a.addressLine1.trim().toLowerCase() === customer.addressLine1.trim().toLowerCase() &&
        a.postalCode.trim() === customer.postalCode.trim() &&
        a.phone === customer.phone
    );
    if (duplicate) return;

    await prisma.userAddress.create({
      data: {
        userId,
        label: existing.length === 0 ? "Home" : "Saved Address",
        fullName: customer.name,
        phone: customer.phone,
        addressLine1: customer.addressLine1,
        addressLine2: customer.addressLine2 ?? null,
        city: customer.city,
        state: customer.state,
        postalCode: customer.postalCode,
        country: customer.country,
        isDefault: existing.length === 0,
      },
    });
  } catch {
    // Non-fatal: saving address convenience must never fail an order.
  }
}

export async function listUserOrders(user) {
  const orders = await prisma.order.findMany({
    where: {
      OR: [{ userId: user.id }, { customerEmail: user.email }],
    },
    include: {
      items: {
        include: {
          product: { select: { slug: true, isActive: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return orders.map(toAccountOrder);
}

export async function getUserOrderForInvoice(user, orderNumber) {
  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      OR: [{ userId: user.id }, { customerEmail: user.email }],
    },
    include: { items: true },
  });
  if (!order) throw new HttpError(404, "Order not found");
  if (order.paymentStatus !== "PAID") throw new HttpError(400, "Tax invoice is available once payment is completed.");
  return order;
}

export async function getAccountSummary(user) {
  const [orders, addresses] = await Promise.all([
    listUserOrders(user),
    listUserAddresses(user.id),
  ]);

  const paidOrdersCount = orders.filter((o) => o.paymentStatus === "PAID").length;
  return {
    user: toPublicUser(user),
    orders,
    addresses,
    stats: {
      totalOrders: orders.length,
      paidOrders: paidOrdersCount,
      savedAddresses: addresses.length,
    },
  };
}
