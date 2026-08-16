import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { Infer, v } from "convex/values";
import { ROLES } from "./roles";

export { ROLES } from "./roles";

export const roleValidator = v.union(
  v.literal(ROLES.USER),
  v.literal(ROLES.SUPER_ADMIN),
  v.literal(ROLES.ADMIN),
  v.literal(ROLES.EMPLOYEE),
);
export type Role = Infer<typeof roleValidator>;

/** Lifecycle of a customer order. */
export const orderStatusValidator = v.union(
  v.literal("new"),
  v.literal("confirmed"),
  v.literal("preparing"),
  v.literal("shipped"),
  v.literal("delivered"),
  v.literal("cancelled"),
);
export type OrderStatus = Infer<typeof orderStatusValidator>;

/** A point in an order's life: status + timestamp (for the customer timeline). */
export const orderStatusEventValidator = v.object({
  status: orderStatusValidator,
  at: v.number(), // epoch ms when the status was applied
});
export type OrderStatusEvent = Infer<typeof orderStatusEventValidator>;

/** Payment methods — COD is the default; the rest are architecture-ready. */
export const paymentMethodValidator = v.union(
  v.literal("cod"),
  v.literal("bank_transfer"),
  v.literal("zain_cash"),
);
export type PaymentMethod = Infer<typeof paymentMethodValidator>;

/** Delivery zones — Karbala fast lane vs. the rest of Iraq. */
export const deliveryMethodValidator = v.union(
  v.literal("karbala"),
  v.literal("other"),
);
export type DeliveryMethod = Infer<typeof deliveryMethodValidator>;

/** Loyalty tier — New / Returning / VIP, auto-assigned from order history. */
export const customerTierValidator = v.union(
  v.literal("new"),
  v.literal("returning"),
  v.literal("vip"),
);
export type CustomerTier = Infer<typeof customerTierValidator>;

/** Contact-inquiry lifecycle: new → read → archived (deleted removes). */
export const inquiryStatusValidator = v.union(
  v.literal("new"),
  v.literal("read"),
  v.literal("archived"),
);
export type InquiryStatus = Infer<typeof inquiryStatusValidator>;

/** Lifecycle of an installment request: pending → approved → completed,
 *  with rejected / needs_docs as terminal or pending-extra-docs states. */
export const installmentStatusValidator = v.union(
  v.literal("pending"), // new request awaiting review
  v.literal("approved"), // approved — customer can collect / pay
  v.literal("rejected"), // declined by the company
  v.literal("completed"), // installments fully settled
  v.literal("needs_docs"), // admin requested more documents
);
export type InstallmentStatus = Infer<typeof installmentStatusValidator>;

/** A point in an installment request's life: status + timestamp + optional note. */
export const installmentStatusEventValidator = v.object({
  status: installmentStatusValidator,
  at: v.number(), // epoch ms when the status was applied
  note: v.optional(v.string()), // short admin note for the timeline
});
export type InstallmentStatusEvent = Infer<typeof installmentStatusEventValidator>;

/** Repair & maintenance workflow — received → inspection → repair → pickup.
 *  Each change records a timestamp + the employee who made it. */
export const repairStatusValidator = v.union(
  v.literal("received"), // device received at the shop
  v.literal("waiting_inspection"), // queued for diagnosis
  v.literal("inspection_complete"), // diagnosis done, awaiting customer decision
  v.literal("waiting_approval"), // repair estimate awaiting customer approval
  v.literal("waiting_parts"), // approved, waiting for spare parts
  v.literal("under_repair"), // actively being repaired
  v.literal("quality_check"), // repair finished, quality control in progress
  v.literal("ready_pickup"), // ready for customer pickup
  v.literal("delivered"), // picked up by the customer
  v.literal("cancelled"), // cancelled (customer or shop)
);
export type RepairStatus = Infer<typeof repairStatusValidator>;

/** A point in a repair request's life: status + timestamp + employee + note. */
export const repairStatusEventValidator = v.object({
  status: repairStatusValidator,
  at: v.number(), // epoch ms when the status was applied
  by: v.optional(v.id("users")), // employee who changed it
  byName: v.optional(v.string()), // snapshot of the employee's name
  note: v.optional(v.string()), // short note for the timeline
});
export type RepairStatusEvent = Infer<typeof repairStatusEventValidator>;

/** Lifecycle of an electronic warranty certificate. The stored value is
 *  refreshed lazily; every read also recomputes it from the end date so it
 *  is always accurate (active → expiring_soon → expired). */
export const warrantyStatusValidator = v.union(
  v.literal("active"), // currently valid
  v.literal("expiring_soon"), // within the expiry warning window
  v.literal("expired"), // warranty period has ended
  v.literal("void"), // certificate voided (e.g. device replaced)
);
export type WarrantyStatus = Infer<typeof warrantyStatusValidator>;

/** A point in a warranty's life: what happened + timestamp + actor + note. */
export const warrantyTimelineEventValidator = v.object({
  status: v.string(), // label of the event (activated, claim_approved, …)
  at: v.number(), // epoch ms
  byName: v.optional(v.string()), // staff member who acted
  note: v.optional(v.string()), // short note
});
export type WarrantyTimelineEvent = Infer<typeof warrantyTimelineEventValidator>;

/** Lifecycle of a warranty claim: pending → approved → repaired/replaced. */
export const warrantyClaimStatusValidator = v.union(
  v.literal("pending"), // submitted, awaiting review
  v.literal("approved"), // repair / replacement authorized
  v.literal("rejected"), // declined (out of coverage)
  v.literal("repaired"), // device repaired under warranty
  v.literal("replaced"), // device replaced under warranty
  v.literal("closed"), // claim fully closed
);
export type WarrantyClaimStatus = Infer<typeof warrantyClaimStatusValidator>;

/** A point in a warranty claim's life: status + timestamp + actor + note. */
export const warrantyClaimEventValidator = v.object({
  status: warrantyClaimStatusValidator,
  at: v.number(), // epoch ms
  byName: v.optional(v.string()), // staff member who acted
  note: v.optional(v.string()), // short note
});
export type WarrantyClaimEvent = Infer<typeof warrantyClaimEventValidator>;

/** Coupon discount type. */
export const couponTypeValidator = v.union(
  v.literal("percentage"), // e.g. 10%
  v.literal("fixed"), // e.g. 5,000 د.ع
  v.literal("free_shipping"), // waives the delivery fee
);
export type CouponType = Infer<typeof couponTypeValidator>;

/** What a coupon applies to. */
export const couponAppliesToValidator = v.union(
  v.literal("all"), // entire store
  v.literal("categories"), // selected categories only
  v.literal("products"), // selected products only
);
export type CouponAppliesTo = Infer<typeof couponAppliesToValidator>;

/** Who may use a coupon. */
export const couponCustomerLimitValidator = v.union(
  v.literal("everyone"),
  v.literal("first_order"), // first order only per phone
  v.literal("returning"), // returning customers (2+ orders) only
  v.literal("vip"), // VIP customers only
);
export type CouponCustomerLimit = Infer<typeof couponCustomerLimitValidator>;

/* ------------------------------------------------------------------ */
/*  Homepage store sections (the 9 product-driven homepage blocks)     */
/* ------------------------------------------------------------------ */

/** Store section keys — must mirror src/lib/store-sections.ts. */
export const storeSectionKeyValidator = v.union(
  v.literal("phones"),
  v.literal("newArrivals"),
  v.literal("laptops"),
  v.literal("bestLaptops"),
  v.literal("gaming"),
  v.literal("tablets"),
  v.literal("accessories"),
  v.literal("used"),
  v.literal("offers"),
);
export type StoreSectionKey = Infer<typeof storeSectionKeyValidator>;

/** Shared field map — used by both the typed validator and the table. */
export const storeSectionFields = {
  key: storeSectionKeyValidator,
  label: v.string(), // admin-facing label
  enabled: v.boolean(), // visible on the homepage
  title: v.optional(v.string()), // public heading override
  eyebrow: v.optional(v.string()), // public eyebrow override
  brands: v.optional(v.array(v.string())), // brand tab filter (empty = all)
  maxCount: v.optional(v.number()), // grid products limit
  railCount: v.optional(v.number()), // rail products limit
  productIds: v.optional(v.array(v.string())), // exact products (empty = auto)
};

/** Typed admin config for one homepage store section. */
export const storeSectionConfigValidator = v.object(storeSectionFields);
export type StoreSectionConfigDoc = Infer<typeof storeSectionConfigValidator>;

const schema = defineSchema(
  {
    // default auth tables using convex auth.
    ...authTables, // do not remove or modify

    // the users table is the default users table that is brought in by the authTables
    users: defineTable({
      name: v.optional(v.string()), // name of the user. do not remove
      image: v.optional(v.string()), // image of the user. do not remove
      email: v.optional(v.string()), // email of the user. do not remove
      emailVerificationTime: v.optional(v.number()), // email verification time. do not remove
      isAnonymous: v.optional(v.boolean()), // is the user anonymous. do not remove

      role: v.optional(roleValidator), // role of the user. do not remove

      // ---- Employee Management fields (English keys only) ----
      joined: v.optional(v.number()), // epoch ms when the employee joined the team
      jobTitle: v.optional(v.string()), // job title (e.g. موظف مبيعات)
      phone: v.optional(v.string()), // employee phone number
      address: v.optional(v.string()), // employee address
      notes: v.optional(v.string()), // private employee notes
      lastLogin: v.optional(v.number()), // epoch ms of the employee's last login
      suspendedAt: v.optional(v.number()), // epoch ms when the employee was suspended
      suspendedBy: v.optional(v.id("users")), // admin who suspended the employee
    }).index("email", ["email"]), // index for the email. do not remove or modify

    // internal key/value settings (e.g. the permanent first-admin bootstrap flag)
    appSettings: defineTable({
      key: v.string(),
      value: v.any(),
    }).index("by_key", ["key"]),

    // Admin-dashboard-only OTP codes (staff authentication). Completely
    // separate from customer login: only staff accounts (super_admin / admin
    // / employee) can request or redeem a code, codes are stored hashed,
    // expire, and are single-use. See src/convex/staffOtp.ts + adminOtp.ts.
    staffOtpCodes: defineTable({
      email: v.string(), // normalized staff email (lowercase, trimmed)
      userId: v.id("users"), // the staff user the code belongs to
      codeHash: v.string(), // SHA-256 hex of the 6-digit code
      expiresAt: v.number(), // epoch ms when the code expires
      attempts: v.number(), // failed verification attempts
      createdAt: v.number(), // epoch ms (resend throttling)
    }).index("by_email", ["email"]),

    // product catalog — the single source of truth for the store.
    // Orders, cart, search and the customer website read from this table.
    products: defineTable({
      nameAr: v.string(), // Arabic product name (required)
      nameEn: v.optional(v.string()), // English product name
      brand: v.optional(v.string()), // brand name
      category: v.optional(v.string()), // category name
      condition: v.optional(v.string()), // product condition (جديد / شبه جديد / مستعمل…)
      sku: v.optional(v.string()), // stock keeping unit (auto-generated if empty)
      barcode: v.optional(v.string()), // barcode (optional)
      price: v.number(), // current selling price (IQD)
      oldPrice: v.optional(v.number()), // pre-discount price (IQD)
      stockQuantity: v.number(), // items in stock
      lowStockThreshold: v.optional(v.number()), // below this = low stock (default 5)
      warranty: v.optional(v.string()), // warranty description
      warrantyMonths: v.optional(v.number()), // warranty duration in months (default 12)
      description: v.optional(v.string()), // product description
      specs: v.optional(v.array(v.string())), // technical specifications (lines)
      features: v.optional(v.array(v.string())), // product features (lines)
      images: v.optional(
        v.array(
          v.object({
            storageId: v.string(), // Convex storage id
            url: v.string(), // resolved storage url
          }),
        ),
      ), // ordered images; the first one is the main image
      featured: v.optional(v.boolean()), // featured product flag
      isAvailable: v.optional(v.boolean()), // visible for sale on the storefront
    })
      .index("by_category", ["category"])
      .index("by_brand", ["brand"])
      .index("by_featured", ["featured"])
      .index("by_sku", ["sku"]),

    // customer orders — created by the storefront, managed in the admin dashboard.
    orders: defineTable({
      orderNumber: v.string(), // human-friendly sequential number, e.g. TB-1001
      status: orderStatusValidator, // new → confirmed → preparing → shipped → delivered / cancelled
      statusHistory: v.optional(v.array(orderStatusEventValidator)), // chronological status events (customer timeline)
      customer: v.object({
        name: v.string(), // full name
        phone: v.string(), // primary phone
        altPhone: v.optional(v.string()), // alternative phone
        governorate: v.string(), // governorate (محافظة)
        city: v.string(), // city / district
        address: v.string(), // full address
        landmark: v.optional(v.string()), // nearest landmark
        notes: v.optional(v.string()), // order notes
      }),
      items: v.array(
        v.object({
          productId: v.id("products"),
          nameAr: v.string(), // snapshot of the product name at order time
          nameEn: v.optional(v.string()),
          image: v.optional(v.string()), // snapshot of the main image URL
          price: v.number(), // unit price at order time (server-computed)
          oldPrice: v.optional(v.number()),
          quantity: v.number(),
        }),
      ),
      subtotal: v.number(), // sum of (unit price × qty)
      discount: v.number(), // savings from old price
      shippingFee: v.number(), // delivery fee (0 when a free-shipping coupon applies)
      total: v.number(), // subtotal − discount − coupon + shipping
      paymentMethod: paymentMethodValidator,
      deliveryMethod: deliveryMethodValidator,
      estimatedDelivery: v.string(), // human readable delivery window
      customerId: v.optional(v.id("users")), // set when the customer is signed in
      coupon: v.optional(
        v.object({
          code: v.string(), // coupon code used
          type: couponTypeValidator, // how the discount was computed
          discount: v.number(), // amount actually applied (IQD)
        }),
      ), // snapshot of the coupon applied to this order
    })
      .index("by_orderNumber", ["orderNumber"])
      .index("by_status", ["status"])
      .index("by_customer_phone", ["customer.phone"])
      .index("by_customerId", ["customerId"]),

    // customers — one profile per phone number, auto-created from orders.
    // Re-orders with the same phone update the same profile (no duplicates).
    customers: defineTable({
      customerNumber: v.number(), // sequential human-friendly number (C-1001)
      phone: v.string(), // normalized 0XXXXXXXXX — the dedupe key
      name: v.string(),
      altPhone: v.optional(v.string()),
      governorate: v.optional(v.string()),
      city: v.optional(v.string()),
      address: v.optional(v.string()),
      landmark: v.optional(v.string()),
      orderCount: v.number(), // total orders placed (all statuses)
      completedOrders: v.number(), // delivered orders
      totalSpent: v.number(), // sum of DELIVERED order totals (cancelled/in-flight excluded)
      firstOrderDate: v.number(), // _creationTime of the first order
      lastOrderDate: v.number(), // _creationTime of the most recent order
      tier: customerTierValidator, // new / returning / vip
      notes: v.optional(v.string()), // private admin notes
    })
      .index("by_phone", ["phone"])
      .index("by_tier", ["tier"])
      .index("by_governorate", ["governorate"])
      .index("by_lastOrderDate", ["lastOrderDate"])
      .index("by_totalSpent", ["totalSpent"])
      .index("by_orderCount", ["orderCount"]),

    // contact & inquiry messages from the customer website — managed in the
    // admin inbox (new / read / archived; deleted removes permanently).
    inquiries: defineTable({
      name: v.string(), // sender full name
      phone: v.string(), // sender phone (for WhatsApp / calls)
      email: v.optional(v.string()), // optional email
      subject: v.string(), // short subject line
      message: v.string(), // message body
      status: inquiryStatusValidator, // new → read → archived
      readAt: v.optional(v.number()), // when it was marked read
      replyNotes: v.optional(v.string()), // private admin notes about the reply
    })
      .index("by_status", ["status"])
      .index("by_phone", ["phone"]),

    // singleton store configuration (shipping fees + sequence counters)
    storeSettings: defineTable({
      karbalaFee: v.number(), // delivery fee inside Karbala
      otherFee: v.number(), // delivery fee to other governorates
      lastOrderNumber: v.number(), // counter used to generate sequential order numbers
      lastCustomerNumber: v.optional(v.number()), // counter used to generate sequential customer numbers
      lastInstallmentNumber: v.optional(v.number()), // counter used to generate sequential installment request numbers
      lastRepairNumber: v.optional(v.number()), // counter used to generate sequential repair request numbers
      lastWarrantyNumber: v.optional(v.number()), // counter used to generate sequential warranty numbers
      lastWarrantyClaimNumber: v.optional(v.number()), // counter used to generate sequential warranty claim numbers
    }),

    // installment (تقسيط) requests — submitted from the customer website,
    // reviewed & managed in the admin dashboard. Documents are stored in
    // Convex storage and referenced by { storageId, url, name }.
    installmentRequests: defineTable({
      requestNumber: v.string(), // human-friendly sequential number, e.g. TB-INS-1001
      status: installmentStatusValidator, // pending → approved → completed / rejected / needs_docs
      statusHistory: v.optional(v.array(installmentStatusEventValidator)), // chronological status events
      customer: v.object({
        fullName: v.string(),
        phone: v.string(), // normalized 0XXXXXXXXX
        province: v.string(),
        city: v.string(),
        address: v.string(),
      }),
      financial: v.object({
        nationalId: v.string(), // رقم الهوية الوطنية
        job: v.string(), // الوظيفة
        monthlySalary: v.number(), // الراتب الشهري
        employer: v.string(), // جهة العمل
      }),
      installment: v.object({
        productId: v.optional(v.id("products")), // product when picked from the store
        productName: v.string(), // snapshot of the selected product
        productPrice: v.number(), // product price at request time
        downPayment: v.number(), // الدفعة الأولى
        months: v.number(), // عدد الأشهر (6 / 12 / 18 / 24)
        monthlyPayment: v.number(), // القسط الشهري المحسوب
      }),
      notes: v.optional(v.string()), // customer notes
      documents: v.optional(
        v.array(
          v.object({
            storageId: v.string(),
            url: v.string(),
            name: v.string(), // original file name
          }),
        ),
      ), // uploaded documents: national ID, residence card, salary letter…
      assignedTo: v.optional(v.id("users")), // staff member handling this request
      internalNotes: v.optional(v.string()), // private admin notes
    })
      .index("by_requestNumber", ["requestNumber"])
      .index("by_status", ["status"])
      .index("by_phone", ["customer.phone"])
      .index("by_assignedTo", ["assignedTo"]),

    // repair (صيانة) requests — submitted from the customer website, managed
    // in the admin dashboard with a full status workflow, technician tracking,
    // cost breakdown and printed documents (invoice / receipts).
    repairRequests: defineTable({
      requestNumber: v.string(), // human-friendly sequential number, e.g. TB-RPR-1001
      status: repairStatusValidator, // received → … → ready_pickup → delivered / cancelled
      statusHistory: v.optional(v.array(repairStatusEventValidator)), // timeline with employee + timestamp
      customer: v.object({
        fullName: v.string(),
        phone: v.string(), // normalized 0XXXXXXXXX
        altPhone: v.optional(v.string()),
        governorate: v.string(),
        city: v.string(),
        address: v.string(),
        preferredContact: v.optional(v.string()), // preferred contact method
        preferredPickup: v.optional(v.string()), // pickup or store visit
        preferredDate: v.optional(v.string()), // preferred date
      }),
      device: v.object({
        type: v.string(), // phone / tablet / laptop / smart_watch / other
        brand: v.string(),
        model: v.string(),
        color: v.optional(v.string()),
        serial: v.optional(v.string()), // serial number
        imei: v.optional(v.string()), // serial / IMEI
        warrantyStatus: v.optional(v.string()), // warranty status
        purchaseDate: v.optional(v.string()), // purchase date (optional)
      }),
      problem: v.object({
        category: v.string(), // problem category
        description: v.string(), // detailed problem description
        accessories: v.optional(v.array(v.string())), // accessories received (charger, box, SIM…)
      }),
      images: v.optional(
        v.array(
          v.object({
            storageId: v.string(),
            url: v.string(),
            name: v.string(), // original file name
            type: v.string(), // device | damage | invoice
          }),
        ),
      ), // uploaded photos: device, damage, invoice
      notes: v.optional(v.string()), // customer notes
      technicianId: v.optional(v.id("users")), // assigned technician (staff)
      technicianName: v.optional(v.string()), // snapshot of the technician's name
      assignedAt: v.optional(v.number()), // when the technician was assigned
      completedAt: v.optional(v.number()), // when the repair was delivered
      estimatedCost: v.optional(v.number()), // estimated repair cost (IQD)
      finalCost: v.optional(v.number()), // final invoice total (IQD)
      costBreakdown: v.optional(
        v.array(
          v.object({
            label: v.string(),
            amount: v.number(),
          }),
        ),
      ), // cost lines: labor, parts, services…
      partsUsed: v.optional(
        v.array(
          v.object({
            name: v.string(),
            quantity: v.number(),
            unitPrice: v.number(),
          }),
        ),
      ), // spare parts used on this repair
      technicianNotes: v.optional(v.string()), // notes from the technician
      internalNotes: v.optional(v.string()), // private admin notes
    })
      .index("by_requestNumber", ["requestNumber"])
      .index("by_status", ["status"])
      .index("by_phone", ["customer.phone"])
      .index("by_technician", ["technicianId"])
      .index("by_deviceType", ["device.type"])
      .index("by_brand", ["device.brand"]),

    // electronic warranties (الضمان) — automatically generated when a delivered
    // order is marked as delivered. One certificate per product line item.
    warranties: defineTable({
      warrantyNumber: v.string(), // human-friendly sequential number, e.g. TB-WRN-1001
      orderId: v.id("orders"), // the order that delivered this product
      orderNumber: v.string(), // snapshot of the order number
      invoiceNumber: v.string(), // the invoice = the order number
      productId: v.id("products"), // the delivered product
      productName: v.string(), // snapshot of the Arabic product name
      productImage: v.optional(v.string()), // snapshot of the main image URL
      brand: v.optional(v.string()), // snapshot of the brand
      serialNumber: v.optional(v.string()), // IMEI / serial (filled by staff later)
      customerName: v.string(), // snapshot of the customer name
      customerPhone: v.string(), // snapshot of the customer phone
      purchaseDate: v.number(), // epoch ms of the purchase (delivery date)
      warrantyStartDate: v.number(), // epoch ms the warranty became active
      warrantyEndDate: v.number(), // epoch ms the warranty expires
      warrantyMonths: v.number(), // duration in months
      status: warrantyStatusValidator, // active / expiring_soon / expired / void
      terms: v.optional(v.string()), // warranty terms & coverage text
      timeline: v.optional(v.array(warrantyTimelineEventValidator)), // activated, claims, edits…
      notes: v.optional(v.string()), // private admin notes
    })
      .index("by_warrantyNumber", ["warrantyNumber"])
      .index("by_orderNumber", ["orderNumber"])
      .index("by_phone", ["customerPhone"])
      .index("by_status", ["status"]),

    // warranty claims — one device issue per claim, processed by staff with a
    // full workflow (approve / reject / mark repaired / replace / close).
    warrantyClaims: defineTable({
      claimNumber: v.string(), // human-friendly sequential number, e.g. TB-CLM-1001
      warrantyId: v.id("warranties"), // the warranty this claim belongs to
      warrantyNumber: v.string(), // snapshot of the warranty number
      status: warrantyClaimStatusValidator, // pending → approved → repaired/replaced → closed
      issue: v.string(), // what the customer reported
      diagnosis: v.optional(v.string()), // technician diagnosis
      resolution: v.optional(v.string()), // how it was resolved
      repairType: v.optional(v.union(v.literal("repair"), v.literal("replace"))), // repaired or replaced
      assignedTo: v.optional(v.id("users")), // staff member processing this claim
      assignedName: v.optional(v.string()), // snapshot of the assignee's name
      timeline: v.optional(v.array(warrantyClaimEventValidator)), // claim status events
      notes: v.optional(v.string()), // private admin notes
    })
      .index("by_warranty", ["warrantyId"])
      .index("by_status", ["status"])
      .index("by_assignedTo", ["assignedTo"]),

    // ---- Website CMS ---------------------------------------------------
    // One doc per editable website section (hero, about, contact, social,
    // footer, seo, settings, homeSections). Values are arbitrary JSON; the
    // admin page edits them and the public site reflects changes instantly.
    cmsContent: defineTable({
      key: v.string(), // e.g. "hero" | "about" | "contact" | ...
      value: v.any(), // the section's editable content
      updatedAt: v.number(), // last edit timestamp (epoch ms)
    }).index("by_key", ["key"]),

    // Homepage banners — multiple, ordered, schedulable, activatable.
    cmsBanners: defineTable({
      title: v.string(),
      subtitle: v.optional(v.string()),
      image: v.optional(
        v.object({
          storageId: v.string(),
          url: v.string(),
        }),
      ),
      link: v.optional(v.string()), // CTA target (internal anchor or URL)
      active: v.boolean(), // visible or hidden
      order: v.number(), // display order (lowest first)
      startAt: v.optional(v.number()), // scheduled window start (epoch ms)
      endAt: v.optional(v.number()), // scheduled window end (epoch ms)
    }).index("by_order", ["order"]),

    // Policy pages (privacy, terms, return, shipping) rendered at /policy/:key
    cmsPolicies: defineTable({
      key: v.string(), // "privacy" | "terms" | "return" | "shipping"
      title: v.string(),
      content: v.string(), // markdown-ish plain text, paragraphs split by blank lines
    }).index("by_key", ["key"]),

    // ---- Homepage store sections ---------------------------------------
    // Typed, ordered, admin-managed configs for the product-driven homepage
    // sections. The whole list is replaced on every save (order = array index).
    storeSections: defineTable({
      ...storeSectionFields,
      order: v.number(), // display order (lowest first)
      updatedAt: v.number(), // last save timestamp (epoch ms)
    }).index("by_order", ["order"]),

    // ---- Coupons & promotions -----------------------------------------
    // One coupon per code; usage counters are maintained atomically when an
    // order is created so analytics stay accurate without extra queries.
    coupons: defineTable({
      code: v.string(), // uppercase code, e.g. "RAMADAN10"
      type: couponTypeValidator, // percentage | fixed | free_shipping
      description: v.optional(v.string()), // admin-facing description
      discountValue: v.number(), // percent (1-100) or fixed amount in IQD
      startAt: v.optional(v.number()), // campaign window start (epoch ms)
      expiresAt: v.optional(v.number()), // campaign window end (epoch ms)
      maxUses: v.optional(v.number()), // total allowed uses (unlimited when unset)
      usesPerCustomer: v.optional(v.number()), // allowed uses per phone (unlimited when unset)
      minOrderAmount: v.optional(v.number()), // minimum cart net to use it
      maxDiscount: v.optional(v.number()), // cap on the discount (mainly for %)
      active: v.boolean(), // enabled or disabled
      appliesTo: couponAppliesToValidator, // all | categories | products
      categoryIds: v.optional(v.array(v.string())), // category names when appliesTo = categories
      productIds: v.optional(v.array(v.id("products"))), // product ids when appliesTo = products
      customerLimit: couponCustomerLimitValidator, // everyone | first_order | returning | vip
      usageCount: v.number(), // total uses so far
      totalDiscountGiven: v.number(), // cumulative discount given (IQD)
      revenueGenerated: v.number(), // cumulative order totals that used it (IQD)
    })
      .index("by_code", ["code"])
      .index("by_active", ["active"]),

    // One row per coupon use — powers per-customer limits and usage history.
    couponUsages: defineTable({
      couponId: v.id("coupons"),
      code: v.string(), // snapshot of the code
      customerPhone: v.string(), // normalized phone that used it
      orderId: v.id("orders"),
      discount: v.number(), // discount applied to that order (IQD)
      orderTotal: v.number(), // final order total after coupon (IQD)
      usedAt: v.number(), // epoch ms
    })
      .index("by_coupon", ["couponId"])
      .index("by_coupon_phone", ["couponId", "customerPhone"]),

    // customer wishlist — one row per (user, product) pair, synced across
    // devices after login. Rows are skipped in reads if the product is deleted.
    wishlistItems: defineTable({
      userId: v.id("users"), // the signed-in customer
      productId: v.id("products"), // the saved product
      addedAt: v.number(), // epoch ms when it was added
    })
      .index("by_user", ["userId"])
      .index("by_user_product", ["userId", "productId"]),

    // Short-lived, single-use upload tickets — the storefront gate for file
    // uploads (installment documents / repair photos). Guests may request a
    // ticket (rate-capped per kind) and exchange it EXACTLY ONCE for a storage
    // upload URL; see src/convex/uploads.ts + uploadAccess.ts.
    uploadTickets: defineTable({
      token: v.string(), // random UUID — the secret the caller exchanges
      kind: v.string(), // "installment" | "repair"
      createdAt: v.number(), // epoch ms when minted
      expiresAt: v.number(), // epoch ms when it expires (TTL enforced server-side)
      usedAt: v.optional(v.number()), // epoch ms when consumed (single use)
      userId: v.optional(v.id("users")), // caller when signed in (informational)
    })
      .index("by_token", ["token"])
      .index("by_kind", ["kind"]),

    // add other tables here

    // tableName: defineTable({
    //   ...
    //   // table fields
    // }).index("by_field", ["field"])
  },
  {
    schemaValidation: false,
  },
);

export default schema;
