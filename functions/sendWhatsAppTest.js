import admin from "firebase-admin";
import { defineSecret, defineString } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";

const accessToken = defineSecret("WHATSAPP_TEST_ACCESS_TOKEN");
const senderId = defineString("WHATSAPP_TEST_PHONE_NUMBER_ID", { default: "" });
const recipient = defineString("WHATSAPP_TEST_RECIPIENT", { default: "" });
const graphVersion = defineString("WHATSAPP_TEST_GRAPH_VERSION", { default: "v25.0" });

export const sendWhatsAppTest = onCall(
  { secrets: [accessToken], timeoutSeconds: 30 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in to send a WhatsApp test.");
    }

    const users = await admin.firestore().collection("users")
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

    let response;
    let result;
    try {
      response = await fetch(`https://graph.facebook.com/${version}/${from}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken.value()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: { name: "hello_world", language: { code: "en_US" } },
        }),
        signal: AbortSignal.timeout(15000),
      });
      result = await response.json();
    } catch {
      throw new HttpsError("unavailable", "Could not confirm the WhatsApp test request.");
    }

    const message = result.messages?.[0];
    if (!response.ok || !message?.id) {
      throw new HttpsError("failed-precondition", "Meta did not accept the WhatsApp test request.", {
        metaCode: Number.isInteger(result.error?.code) ? result.error.code : null,
        metaSubcode: Number.isInteger(result.error?.error_subcode) ? result.error.error_subcode : null,
      });
    }

    return { id: message.id, status: message.message_status ?? "accepted" };
  },
);
