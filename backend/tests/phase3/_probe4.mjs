import { createMemDb, setUpFromMigrations } from "../apply-migrations.js";
import { DataType } from "pg-mem";

const db = createMemDb();
db.public.registerFunction({
  name: "to_timestamp",
  args: [DataType.float],
  returns: DataType.timestamp,
  implementation: (v) => new Date(v * 1000),
});
const notes = [];
setUpFromMigrations(db, notes);
const { Pool } = db.adapters.createPg();
const pool = new Pool();
const client = await pool.connect();
try {
  // interval cast from param
  const r1 = await client.query(
    `SELECT count(*)::int AS c FROM login_attempts WHERE created_at > now() - ($1 || ' minutes')::interval`,
    ["15"],
  );
  console.log("interval cast:", r1.rows[0].c);

  // to_timestamp(double precision / 1000)
  const r2 = await client.query(
    `SELECT to_timestamp($1::double precision / 1000) AS t`,
    [Date.now()],
  );
  console.log("to_timestamp:", r2.rows[0].t instanceof Date ? "Date OK" : typeof r2.rows[0].t);

  // jsonb param cast in INSERT
  const r3 = await client.query(
    `INSERT INTO orders (order_number, status, status_history, customer_name, customer_phone, governorate, city, address, subtotal, shipping_fee, total, estimated_delivery, payment_method, delivery_method, created_at)
     VALUES ('TB-9001', 'new', $1::jsonb, 'زيد', '07700000000', 'كربلاء', 'كربلاء', 'شارع', 1000, 0, 1000, 'يوم', 'cod', 'karbala', now()) RETURNING id`,
    [JSON.stringify([{ status: "new", at: Date.now() }])],
  );
  console.log("jsonb insert:", r3.rows[0].id ? "OK" : "no id");

  // reading jsonb back
  const r4 = await client.query(`SELECT status_history FROM orders WHERE order_number = 'TB-9001'`);
  console.log("jsonb read:", Array.isArray(r4.rows[0].status_history) ? "array OK" : typeof r4.rows[0].status_history);

  // ANY($1::uuid[])
  const r5 = await client.query(`SELECT count(*)::int AS c FROM products WHERE id = ANY($1::uuid[])`, [[r3.rows[0].id]]);
  console.log("ANY uuid:", r5.rows[0].c);

  // UPDATE ... RETURNING with now()
  const r6 = await client.query(
    `UPDATE store_settings SET last_order_number = last_order_number + 1 WHERE id = 1 RETURNING last_order_number`,
  );
  console.log("sequence:", r6.rows[0].last_order_number);

  // ILIKE with param
  const r7 = await client.query(`SELECT count(*)::int AS c FROM orders WHERE order_number ILIKE $1`, ["%TB-9%"]);
  console.log("ILIKE:", r7.rows[0].c);

  // UPDATE with jsonb cast param
  const r8 = await client.query(
    `UPDATE orders SET status_history = $1::jsonb WHERE order_number = 'TB-9001' RETURNING id`,
    [JSON.stringify([{ status: "new", at: 1 }, { status: "confirmed", at: 2 }])],
  );
  console.log("jsonb update:", r8.rows[0] ? "OK" : "fail");

  // enum param
  const r9 = await client.query(`SELECT $1::user_role AS r`, ["employee"]);
  console.log("enum param:", r9.rows[0].r);
} catch (e) {
  console.error("PROBE ERROR:", e.message?.slice(0, 300));
} finally {
  client.release();
  await pool.end();
}
