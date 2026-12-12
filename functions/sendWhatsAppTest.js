import admin from "firebase-admin";
import { defineSecret, defineString } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const accessToken = defineSecret("WHATSAPP_TEST_ACCESS_TOKEN");
const senderId = defineString("WHATSAPP_TEST_PHONE_NUMBER_ID", { default: "" });
const recipient = defineString("WHATSAPP_TEST_RECIPIENT", { default: "" });
const graphVersion = defineString("WHATSAPP_TEST_GRAPH_VERSION", { default: "v25.0" });

const clinicDate = new Intl.DateTimeFormat("es-GT", {
  timeZone: "America/Guatemala", dateStyle: "long",
});

async function countCompleted(db, start, end) {
  const result = await db.collection("patients")
    .where("complete", "==", true)
    .where("start_time", ">=", start)
    .where("start_time", "<", end)
    .count().get();
  return result.data().count;
}

async function buildDailySummaryTemplate(db, now) {
  // Clinic midnight is 06:00 UTC, matching the daily email's reporting window.
  const clinicClock = new Date(now.getTime() - 6 * 60 * 60 * 1000);
  const year = clinicClock.getUTCFullYear();
  const month = clinicClock.getUTCMonth();
  const day = clinicClock.getUTCDate();
  const start = new Date(Date.UTC(year, month, day, 6));
  const end = new Date(Date.UTC(year, month, day + 1, 6));

  const total = await countCompleted(db, start, end);
  const components = [{
    type: "body",
    parameters: [clinicDate.format(now), String(total)].map((text) => ({ type: "text", text })),
  }];

  return {
    name: "multimedica_resumen_diario_prueba",
    language: { code: "es" },
    components,
  };
}

export const sendWhatsAppTest = onCall(
  { secrets: [accessToken], timeoutSeconds: 30 },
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
    if (report !== undefined && report !== "dailySummary") {
      throw new HttpsError("invalid-argument", "Unknown WhatsApp test report.");
    }
    const url = `https://graph.facebook.com/${version}/${from}`;
    const token = accessToken.value().trim();
    const template = report === "dailySummary"
      ? await buildDailySummaryTemplate(db, new Date())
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
