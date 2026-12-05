import React, { useState } from "react";
import { Alert, Button, Space, Typography } from "antd";
import { getFunctions, httpsCallable } from "firebase/functions";
import { useTranslation } from "react-i18next";

export default function WhatsAppTest() {
  const [t] = useTranslation("global");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function sendTest() {
    setSending(true);
    setFeedback(null);
    try {
      const send = httpsCallable(getFunctions(), "sendWhatsAppTest");
      const { data } = await send();
      const held = data.status === "held_for_quality_assessment";
      setFeedback({ type: held ? "warning" : "info", held, id: data.id });
    } catch (error) {
      setFeedback({ type: "error", code: error.details?.metaCode });
    } finally {
      setSending(false);
    }
  }

  return (
    <Space direction="vertical">
      <Typography.Title level={3}>WhatsApp</Typography.Title>
      <Button onClick={sendTest} loading={sending} disabled={sending}>
        {t("WHATSAPP_TEST_SEND")}
      </Button>
      {feedback && (
        <Alert
          showIcon
          type={feedback.type}
          message={feedback.type === "error"
            ? t("WHATSAPP_TEST_ERROR")
            : feedback.held
              ? t("WHATSAPP_TEST_HELD")
              : t("WHATSAPP_TEST_ACCEPTED")}
          description={feedback.id || (feedback.code ? `Meta: ${feedback.code}` : undefined)}
        />
      )}
    </Space>
  );
}
