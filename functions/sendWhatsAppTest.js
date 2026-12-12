import admin from "firebase-admin";
import { createCanvas } from "canvas";
import Chart from "chart.js/auto";
import { defineSecret, defineString } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const accessToken = defineSecret("WHATSAPP_TEST_ACCESS_TOKEN");
const senderId = defineString("WHATSAPP_TEST_PHONE_NUMBER_ID", { default: "" });
const recipient = defineString("WHATSAPP_TEST_RECIPIENT", { default: "" });
const graphVersion = defineString("WHATSAPP_TEST_GRAPH_VERSION", { default: "v25.0" });

const clinicDate = new Intl.DateTimeFormat("es-GT", {
  timeZone: "America/Guatemala", dateStyle: "long",
});

const dayLabel = new Intl.DateTimeFormat("es-GT", {
  timeZone: "America/Guatemala", day: "numeric", month: "short",
});

async function countCompleted(db, start, end) {
  const result = await db.collection("patients")
    .where("complete", "==", true)
    .where("start_time", ">=", start)
    .where("start_time", "<", end)
    .count().get();
  return result.data().count;
}

function renderVolumeChart(days, counts) {
  const canvas = createCanvas(720, 420);
  const context = canvas.getContext("2d");
  const chart = new Chart(context, {
    type: "bar",
    data: {
      labels: days.map((day) => dayLabel.format(day)),
      datasets: [{
        data: counts,
        backgroundColor: counts.map((_, index) => index === 6 ? "#14734b" : "#9eb5cb"),
        borderRadius: 6,
      }],
    },
    options: {
      responsive: false,
      animation: false,
      layout: { padding: 20 },
      plugins: {
        title: { display: true, text: "Consultas completadas · últimos 7 días", color: "#17354d", font: { size: 26 } },
        legend: { display: false },
      },
      scales: {
        x: { ticks: { color: "#17354d", font: { size: 17 }, maxRotation: 0 }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { precision: 0, color: "#17354d", font: { size: 17 } } },
      },
    },
  });

  context.save();
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.restore();
  const png = canvas.toBuffer("image/png");
  chart.destroy();
  return png;
}

async function prepareChartStep(stage, operation) {
  try {
    return await operation();
  } catch (error) {
    console.error("WhatsApp chart preparation failed", { stage, code: error?.code });
    throw new HttpsError("internal", "Could not prepare the WhatsApp report chart.", { stage });
  }
}

async function uploadVolumeChart(url, token, png) {
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("file", new Blob([png], { type: "image/png" }), "consultas.png");
  let response;
  let result;
  try {
    response = await fetch(`${url}/media`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    result = await response.json();
  } catch {
    throw new HttpsError("unavailable", "Could not upload the WhatsApp report chart.", { stage: "media-upload" });
  }
  if (!response.ok || !result?.id) {
    throw new HttpsError("failed-precondition", "Meta did not accept the report chart.", {
      stage: "media-upload",
      metaCode: result?.error?.code ?? null,
      metaSubcode: result?.error?.error_subcode ?? null,
    });
  }
  return result.id;
}

async function buildDailySummaryTemplate(db, now, chartOptions) {
  // Clinic midnight is 06:00 UTC, matching the daily email's reporting window.
  const clinicClock = new Date(now.getTime() - 6 * 60 * 60 * 1000);
  const year = clinicClock.getUTCFullYear();
  const month = clinicClock.getUTCMonth();
  const day = clinicClock.getUTCDate();
  const start = new Date(Date.UTC(year, month, day, 6));
  const end = new Date(Date.UTC(year, month, day + 1, 6));

  let total;
  let monthToDate;
  let mediaId;
  if (chartOptions) {
    const days = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(year, month, day - 6 + index, 6)));
    const [counts, monthCount] = await prepareChartStep("clinic-counts", () => Promise.all([
      Promise.all(days.map((date, index) => countCompleted(db, date, days[index + 1] ?? end))),
      countCompleted(db, new Date(Date.UTC(year, month, 1, 6)), end),
    ]));
    total = counts[6];
    monthToDate = monthCount;
    const png = await prepareChartStep("chart-render", () => renderVolumeChart(days, counts));
    mediaId = await uploadVolumeChart(chartOptions.url, chartOptions.token, png);
  } else {
    total = await countCompleted(db, start, end);
  }

  const components = [{
    type: "body",
    parameters: [clinicDate.format(now), String(total)]
      .concat(chartOptions ? [String(monthToDate), chartOptions.leadershipMessage] : [])
      .map((text) => ({ type: "text", text })),
  }];
  if (mediaId) {
    components.unshift({ type: "header", parameters: [{ type: "image", image: { id: mediaId } }] });
  }

  return {
    name: chartOptions ? "multimedica_clinic_daily_summary_with_graph" : "multimedica_resumen_diario_prueba",
    language: { code: "es" },
    components,
  };
}

export const sendWhatsAppTest = onCall(
  { secrets: [accessToken], timeoutSeconds: 60 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in to send a WhatsApp test.");
    }

    const db = admin.firestore();
    const users = await db.collection("users")
      .where("uid", "==", request.auth.uid).limit(1).get();
    if (!users.docs[0]?.data().permissions?.settings) {
      throw new HttpsError("permission-denied", "Settings access is required.");
    }

    const from = senderId.value().trim();
    const configuredRecipient = recipient.value().trim();
    const requestedRecipient = request.data?.recipient;
    if (requestedRecipient !== undefined &&
        (typeof requestedRecipient !== "string" || !/^[1-9]\d{6,14}$/.test(requestedRecipient))) {
      throw new HttpsError("invalid-argument", "Use a WhatsApp number with a country code.");
    }
    const to = requestedRecipient ?? configuredRecipient;
    const version = graphVersion.value().trim();
    if (!/^\d+$/.test(from) || !/^[1-9]\d{6,14}$/.test(to) || !/^v\d+\.\d+$/.test(version)) {
      throw new HttpsError("failed-precondition", "Configure the WhatsApp test sender and recipient.");
    }

    const report = request.data?.report;
    if (report !== undefined && report !== "dailySummary" && report !== "dailyChart") {
      throw new HttpsError("invalid-argument", "Unknown WhatsApp test report.");
    }
    const requestedMessage = request.data?.leadershipMessage;
    if (requestedMessage !== undefined &&
        (report !== "dailyChart" || typeof requestedMessage !== "string" || requestedMessage.length > 300)) {
      throw new HttpsError("invalid-argument", "Use up to 300 characters for the leadership message.");
    }
    const leadershipMessage = requestedMessage?.replace(/\s+/g, " ").trim() ||
      "Sin mensaje de la dirección.";
    const url = `https://graph.facebook.com/${version}/${from}`;
    const token = accessToken.value().trim();
    const template = report
      ? await buildDailySummaryTemplate(db, new Date(), report === "dailyChart" ? { url, token, leadershipMessage } : undefined)
      : { name: "hello_world", language: { code: "en_US" } };

    let response;
    let result;
    try {
      response = await fetch(`${url}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template,
        }),
        signal: AbortSignal.timeout(15000),
      });
      result = await response.json();
    } catch {
      throw new HttpsError("unavailable", "Could not confirm the WhatsApp test request.", { stage: "message-send" });
    }

    const message = result.messages?.[0];
    if (!response.ok || !message?.id) {
      throw new HttpsError("failed-precondition", "Meta did not accept the WhatsApp test request.", {
        stage: "message-send",
        metaCode: Number.isInteger(result.error?.code) ? result.error.code : null,
        metaSubcode: Number.isInteger(result.error?.error_subcode) ? result.error.error_subcode : null,
      });
    }

    const status = message.message_status ?? "accepted";
    console.info("WhatsApp message submitted", { template: template.name, language: template.language.code, messageId: message.id, status });
    return { id: message.id, status, template: template.name };
  },
);
