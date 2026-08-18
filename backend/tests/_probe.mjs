import { newDb, DataType } from "pg-mem";
import { randomUUID } from "node:crypto";

const db = newDb();
db.public.registerFunction({
  name: "gen_random_uuid",
  returns: DataType.uuid,
  implementation: () => randomUUID(),
  impure: true,
});
db.public.none("CREATE TABLE roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), key text NOT NULL UNIQUE)");
db.public.none("CREATE TABLE permissions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), key text NOT NULL UNIQUE)");
db.public.none("CREATE TABLE role_permissions (role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE, permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE, PRIMARY KEY (role_id, permission_id))");
db.public.none("INSERT INTO roles (key) VALUES ('super_admin'), ('admin')");
db.public.none("INSERT INTO permissions (key) VALUES ('a.read'), ('b.write'), ('c.delete')");

const t = (label, sql) => {
  try {
    db.public.none(sql);
    const n = Number(db.public.one("SELECT count(*) AS c FROM role_permissions").c);
    console.log(`OK   ${label} (rows=${n})`);
  } catch (e) {
    console.log(`FAIL ${label}: ${String(e.message).slice(0, 120)}`);
  }
};

// a) single-table two-column insert...select
t("a: SELECT id, id FROM permissions", `INSERT INTO role_permissions (role_id, permission_id) SELECT id, id FROM permissions WHERE key = 'a.read'`);

// b) scalar subquery with LIMIT 1
t("b: scalar subquery LIMIT 1", `INSERT INTO role_permissions (role_id, permission_id) SELECT (SELECT id FROM roles WHERE key = 'admin' LIMIT 1), id FROM permissions WHERE key = 'b.write'`);

// c) cross join (comma) form
t("c: comma cross join", `INSERT INTO role_permissions (role_id, permission_id) SELECT r.id, p.id FROM roles r, permissions p WHERE r.key = 'super_admin' AND p.key = 'c.delete'`);
