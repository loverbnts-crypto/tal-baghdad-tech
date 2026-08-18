-- ============================================================================
-- 0002_seed_rbac.sql
-- Seed the app-level RBAC: roles, permissions, role_permissions.
-- Mirrors src/convex/roles.ts + employees.ts semantics:
--   * super_admin -> everything
--   * admin       -> everything except employee management + audit/settings mgmt
--   * employee    -> section-based defaults (refined per employee via
--                    employee_permissions / employee_sections)
--   * customer    -> no dashboard permissions (ownership checks are resource-level)
-- The Phase 4 authorization layer will assert these rules server-side on every
-- endpoint; this seed is the source of truth for what "allowed" means.
-- ============================================================================

BEGIN;

INSERT INTO roles (key, label, description, is_system) VALUES
  ('customer',    'زبون',        'متسوق في المتجر (لا صلاحيات لوحة)', true),
  ('employee',    'موظف',        'موظف بمجموعة أقسام وصلاحيات محددة', true),
  ('admin',       'مدير',        'مدير اللوحة (بدون إدارة الموظفين)', true),
  ('super_admin', 'مدير عام',    'صلاحيات كاملة تشمل الموظفين والإعدادات', true)
ON CONFLICT (key) DO NOTHING;

-- Permissions: one row per (module, verb). Granular like
-- orders.read / orders.update / employees.suspend / files.upload ...
INSERT INTO permissions (key, module, label) VALUES
  -- products
  ('products.read',    'products',    'عرض المنتجات'),
  ('products.create',  'products',    'إنشاء منتج'),
  ('products.update',  'products',    'تعديل منتج'),
  ('products.delete',  'products',    'حذف منتج'),
  -- orders
  ('orders.read',      'orders',      'عرض الطلبات'),
  ('orders.update',    'orders',      'تحديث حالة الطلب'),
  ('orders.settings',  'orders',      'تعديل إعدادات الشحن'),
  -- customers
  ('customers.read',   'customers',   'عرض العملاء'),
  ('customers.update', 'customers',   'تعديل ملاحظات العميل'),
  -- inquiries
  ('inquiries.read',   'inquiries',   'عرض الاستفسارات'),
  ('inquiries.update', 'inquiries',   'معالجة الاستفسارات'),
  ('inquiries.delete', 'inquiries',   'حذف استفسار'),
  -- repairs
  ('repairs.read',     'repairs',     'عرض طلبات الصيانة'),
  ('repairs.update',   'repairs',     'تحديث الصيانة (حالة/تكلفة/ملاحظات)'),
  ('repairs.assign',   'repairs',     'إسناد فني'),
  ('repairs.reports',  'repairs',     'تقارير الصيانة'),
  -- installments
  ('installments.read',   'installments', 'عرض طلبات التقسيط'),
  ('installments.update', 'installments', 'تحديث التقسيط (حالة/ملاحظات)'),
  ('installments.assign', 'installments', 'إسناد موظف'),
  -- warranties
  ('warranties.read',     'warranties',   'عرض الضمانات'),
  ('warranties.update',   'warranties',   'تعديل الضمان/المطالبات'),
  ('warranties.assign',   'warranties',   'إسناد مطالبة'),
  -- coupons
  ('coupons.read',    'coupons',    'عرض الكوبونات'),
  ('coupons.create',  'coupons',    'إنشاء كوبون'),
  ('coupons.update',  'coupons',    'تعديل كوبون'),
  ('coupons.delete',  'coupons',    'حذف كوبون'),
  -- cms
  ('cms.read',        'cms',        'عرض محتوى الموقع'),
  ('cms.update',      'cms',        'تعديل محتوى الموقع'),
  -- employees
  ('employees.read',     'employees', 'عرض الموظفين'),
  ('employees.create',   'employees', 'إضافة موظف'),
  ('employees.update',   'employees', 'تعديل ملف الموظف'),
  ('employees.suspend',  'employees', 'إيقاف/تفعيل موظف'),
  ('employees.roles',    'employees', 'تغيير أدوار الموظفين'),
  ('employees.delete',   'employees', 'إزالة موظف'),
  -- analytics / reports
  ('analytics.read',   'analytics', 'لوحة المؤشرات والتحليلات'),
  ('reports.read',     'reports',   'التقارير'),
  -- files
  ('files.read',       'files',     'قراءة/تحميل ملفات'),
  ('files.upload',     'files',     'رفع ملفات'),
  ('files.delete',     'files',     'حذف ملفات'),
  -- settings / audit
  ('settings.manage',  'settings',  'إدارة إعدادات المتجر'),
  ('audit.read',       'audit',     'قراءة سجل التدقيق')
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Role -> permission mapping
-- ---------------------------------------------------------------------------
WITH all_perms AS (SELECT id FROM permissions),
     r AS (SELECT id, key FROM roles)
-- super_admin: every permission
INSERT INTO role_permissions (role_id, permission_id)
SELECT (SELECT id FROM roles WHERE key = 'super_admin'), id FROM permissions
ON CONFLICT DO NOTHING;

-- admin: everything except employee management, audit, and settings.manage
INSERT INTO role_permissions (role_id, permission_id)
SELECT (SELECT id FROM roles WHERE key = 'admin'), id FROM permissions
WHERE key NOT LIKE 'employees.%' AND key NOT IN ('audit.read', 'settings.manage')
ON CONFLICT DO NOTHING;

-- employee: section-based defaults (operational roles). Admin refines via
-- employee_permissions / employee_sections.
INSERT INTO role_permissions (role_id, permission_id)
SELECT (SELECT id FROM roles WHERE key = 'employee'), id FROM permissions
WHERE key IN (
  'products.read',
  'orders.read', 'orders.update',
  'customers.read',
  'inquiries.read', 'inquiries.update',
  'repairs.read', 'repairs.update', 'repairs.assign', 'repairs.reports',
  'installments.read', 'installments.update',
  'warranties.read', 'warranties.update',
  'coupons.read',
  'cms.read',
  'analytics.read',
  'files.read', 'files.upload'
)
ON CONFLICT DO NOTHING;

-- customer: intentionally NO role_permissions rows (resource-level ownership
-- checks apply instead, e.g. myOrders, wishlist, own warranty/order lookups).

COMMIT;
