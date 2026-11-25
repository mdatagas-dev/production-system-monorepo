// Seed local display examples without changing existing production lines.
const { randomUUID } = require('node:crypto');
const prisma = require('../lib/prisma');

async function main() {
  const host = new URL(process.env.DATABASE_URL).hostname;
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) throw new Error('Display demo seed only supports a local database.');
  const [clock] = await prisma.$queryRaw`SELECT to_char(timezone('Asia/Jakarta', now()), 'YYYY-MM-DD') AS day, extract(hour FROM timezone('Asia/Jakarta', now()))::int AS hour, extract(minute FROM timezone('Asia/Jakarta', now()))::int AS minute`;
  const operator = await prisma.users.findFirst({ where: { deleted_at: null }, select: { id: true } });
  if (!operator) throw new Error('An existing local operator account is required.');
  const shift = clock.hour >= 7 && clock.hour < 16 ? '1' : '2';
  const startHour = clock.hour < 7 ? 0 : clock.hour < 16 ? 7 : 16;
  const summaries = [];
  for (const [type, product, target] of [['IDU', 'Air Conditioner', 60], ['ODU', 'Air Conditioner', 80], ['WM', 'Washing Machine', 40]]) {
    const lineName = `LINE ${type} DEMO`;
    const modelName = `DEMO-${type}-001`;
    const order = `DEMO-DISPLAY-${clock.day}-${type}-${shift}`;
    const result = await prisma.$transaction(async tx => {
      const line = await tx.line.findFirst({ where: { line: lineName, deleted_at: null } }) || await tx.line.create({ data: { line: lineName, display: true } });
      const model = await tx.model.findFirst({ where: { model: modelName, deleted_at: null } }) || await tx.model.create({ data: { model: modelName, brand: 'DEMO', product, unit_type: type === 'WM' ? null : type } });
      if (!await tx.uph.findFirst({ where: { model: model.id, line: line.id } })) await tx.uph.create({ data: { model: model.id, line: line.id, uph: target } });
      let registration = await tx.registscan.findFirst({ where: { order_number: order, subline: lineName } });
      if (registration) return { line: lineName, status: 'already seeded', scans: await tx.recordscan.count({ where: { id_regist: registration.id } }) };
      const id = randomUUID();
      await tx.$executeRaw`INSERT INTO registscan (id, model, unit_type, order_number, po_number, subline, userid, shift, plan, timestamps, is_rework)
        VALUES (${id}::uuid, ${modelName}, ${type === 'WM' ? null : type}, ${order}, ${'DEMO-PO-' + type}, ${lineName}, ${operator.id}, ${shift}, ${target * 8}, ${clock.day}::date + make_interval(hours => ${startHour}::int), false)`;
      let total = 0;
      for (let hour = startHour; hour <= clock.hour; hour++) {
        const ratio = [0.72, 1.08, 0.9, 1.16][(hour + type.length) % 4];
        const seconds = hour === clock.hour ? clock.minute * 60 : 3590;
        const count = Math.floor(target * ratio * seconds / 3600);
        if (!count) continue;
        const prefix = `${order}-${hour}`;
        await tx.$executeRaw`INSERT INTO recordscan (id, id_regist, sn, timestamps)
          SELECT gen_random_uuid(), ${id}, ${prefix} || '-' || n::text,
            ${clock.day}::date + make_interval(hours => ${hour}::int) + (n * ${seconds / (count + 1)}::double precision * interval '1 second')
          FROM generate_series(1, ${count}::int) AS n`;
        total += count;
      }
      return { line: lineName, status: 'created', scans: total };
    });
    summaries.push(result);
  }
  const redis = require('../src/config/redis');
  try {
    await redis.connect();
    await redis.del([...summaries.map(row => `dashboardUphAC:keyword=${row.line}`), 'dashboardUphAC:keyword=undefined']);
  } finally { if (redis.isOpen) await redis.quit(); }
  console.log(JSON.stringify({ day: clock.day, shift, lines: summaries }, null, 2));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
