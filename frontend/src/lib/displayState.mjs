// A production day runs from 07:00 WIB until 07:00 the following day.
const productionHour = (hour) => hour < 7 ? hour + 24 : hour;
const slotOrder = (a, b) =>
  productionHour(Number(a.split(":")[0])) - productionHour(Number(b.split(":")[0]));
const SHIFT_SLOTS = Array.from({ length: 24 }, (_, index) => {
  const hour = (index + 7) % 24;
  return {
    start: String(hour).padStart(2, "0") + ":00",
    end: String((hour + 1) % 24).padStart(2, "0") + ":00",
  };
});

const jakartaClockParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const jakartaPart = (date, type) =>
  jakartaClockParts.formatToParts(date).find((part) => part.type === type)?.value;
const jakartaHour = (date) => Number(jakartaPart(date, "hour"));
const jakartaMinute = (date) => Number(jakartaPart(date, "minute"));
export const jakartaDate = (date, options) =>
  date.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", ...options });
export const jakartaTime = (date, options) =>
  date.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour12: false, ...options });

const toModels = (data) =>
  (data || []).map((model) => {
    const outputCounts = {};
    (model.uph || []).forEach((record) => {
      const hour = Number(record.time) === 24 ? 0 : Number(record.time);
      const count = Number(record.record) || 0;
      if (count > 0) outputCounts[String(hour).padStart(2, "0") + ":00"] = count;
    });
    return {
      model: model.model || "—",
      target: Number(model.suph) || 0,
      totalOutput: Number(model.total) || 0,
      outputCounts,
    };
  });

const pickActiveModel = (models, now) => {
  if (!models.length) return null;
  const currentSlot = String(jakartaHour(now)).padStart(2, "0") + ":00";
  const current = models.find((model) => model.outputCounts[currentSlot] > 0);
  if (current) return current;
  const produced = models.filter((model) => Object.keys(model.outputCounts).length);
  if (!produced.length) return models[models.length - 1];
  return produced
    .slice()
    .sort((a, b) => slotOrder(
      Object.keys(a.outputCounts).sort(slotOrder).pop(),
      Object.keys(b.outputCounts).sort(slotOrder).pop()
    ))
    .pop();
};

export const buildState = (response, line, now, lastUpdated) => {
  const models = toModels(response?.data);
  const active = pickActiveModel(models, now);
  const target = active?.target || 0;
  const currentHour = jakartaHour(now);
  const nowMinutes = productionHour(currentHour) * 60 + jakartaMinute(now);
  const combined = {};
  models.forEach((model) =>
    Object.entries(model.outputCounts).forEach(([slot, count]) => {
      combined[slot] = (combined[slot] || 0) + count;
    })
  );
  const rows = SHIFT_SLOTS.map((slot) => {
    const [startHour, startMinute] = slot.start.split(":").map(Number);
    const start = productionHour(startHour) * 60 + startMinute;
    const end = start + 60;
    const status = nowMinutes >= end ? "past" : nowMinutes >= start ? "current" : "future";
    const resultUPH = status === "future" ? null : combined[slot.start] || 0;
    const achieveRate = resultUPH !== null && target > 0 ? (resultUPH / target) * 100 : null;
    const batches =
      status === "future"
        ? []
        : models
            .map((model) => ({
              model: model.model,
              output: model.outputCounts[slot.start] || 0,
            }))
            .filter((batch) => batch.output > 0)
            .sort((a, b) => b.output - a.output);
    return { ...slot, status, targetUPH: target || null, resultUPH, achieveRate, batches };
  });
  const summaries = models.map((model) => {
    const produced = Object.keys(model.outputCounts).sort(slotOrder);
    const achieveAvg =
      model.target > 0 && produced.length
        ? Number(
            (
              produced.reduce(
                (sum, slot) => sum + (model.outputCounts[slot] / model.target) * 100,
                0
              ) / produced.length
            ).toFixed(1)
          )
        : null;
    return {
      ...model,
      active: active?.model === model.model,
      slotStart: produced[0] || null,
      slotEnd: produced[produced.length - 1] || null,
      achieveAvg,
    };
  });
  return {
    models: summaries,
    rows,
    currentModel: active?.model || "",
    currentLine: line,
    currentTarget: target,
    totalOutput: active?.totalOutput || 0,
    shiftTotalOutput: models.reduce((sum, model) => sum + model.totalOutput, 0),
    currentShift: currentHour >= 7 && currentHour < 16 ? "Shift 1" : "Shift 2",
    lastUpdated,
  };
};

