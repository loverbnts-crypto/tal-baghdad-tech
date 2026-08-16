/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as adminOtp from "../adminOtp.js";
import type * as analytics from "../analytics.js";
import type * as auth from "../auth.js";
import type * as authPassword from "../authPassword.js";
import type * as cms from "../cms.js";
import type * as cmsDefaults from "../cmsDefaults.js";
import type * as coupons from "../coupons.js";
import type * as customers from "../customers.js";
import type * as employees from "../employees.js";
import type * as http from "../http.js";
import type * as inquiries from "../inquiries.js";
import type * as installments from "../installments.js";
import type * as orderAccess from "../orderAccess.js";
import type * as orders from "../orders.js";
import type * as products from "../products.js";
import type * as rateLimit from "../rateLimit.js";
import type * as repairs from "../repairs.js";
import type * as roles from "../roles.js";
import type * as staffAccess from "../staffAccess.js";
import type * as staffOtp from "../staffOtp.js";
import type * as staffSync from "../staffSync.js";
import type * as uploadAccess from "../uploadAccess.js";
import type * as uploads from "../uploads.js";
import type * as users from "../users.js";
import type * as warranties from "../warranties.js";
import type * as warrantyAccess from "../warrantyAccess.js";
import type * as wishlist from "../wishlist.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  adminOtp: typeof adminOtp;
  analytics: typeof analytics;
  auth: typeof auth;
  authPassword: typeof authPassword;
  cms: typeof cms;
  cmsDefaults: typeof cmsDefaults;
  coupons: typeof coupons;
  customers: typeof customers;
  employees: typeof employees;
  http: typeof http;
  inquiries: typeof inquiries;
  installments: typeof installments;
  orderAccess: typeof orderAccess;
  orders: typeof orders;
  products: typeof products;
  rateLimit: typeof rateLimit;
  repairs: typeof repairs;
  roles: typeof roles;
  staffAccess: typeof staffAccess;
  staffOtp: typeof staffOtp;
  staffSync: typeof staffSync;
  uploadAccess: typeof uploadAccess;
  uploads: typeof uploads;
  users: typeof users;
  warranties: typeof warranties;
  warrantyAccess: typeof warrantyAccess;
  wishlist: typeof wishlist;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
