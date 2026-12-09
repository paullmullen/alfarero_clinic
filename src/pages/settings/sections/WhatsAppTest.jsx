import React, { useState } from "react";
import { Alert, Button, Input, Space, Typography } from "antd";
import { getFunctions, httpsCallable } from "firebase/functions";
import { useTranslation } from "react-i18next";

export default function WhatsAppTest() {
  const [t] = useTranslation("global");
  const [destinations, setDestinations] = useState("");
  const [leadershipMessage, setLeadershipMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [results, setResults] = useState([]);

  async function sendTest(report) {
    const entries = destinations.split(/[,\n]+/).map((entry) => entry.trim()).filter(Boolean);
    const numbers = [...new Set(entries.map((entry) => entry.replace(/[+\s()-]/g, "")))];
    setResults([]);
    if (numbers.length > 5 || numbers.some((number) => !/^[1-9]\d{6,14}$/.test(number))) {
      setInvalid(true);
      return;
    }

    setInvalid(false);
    setSending(true);
    try {
      const send = httpsCallable(getFunctions(), "sendWhatsAppTest");
      const recipients = numbers.length ? numbers : [undefined];
      setResults(await Promise.all(recipients.map(async (recipient) => {
        try {
          const { data } = await send({
            ...(recipient && { recipient }),
            ...(report && { report }),
            ...(report === "dailyChart" && { leadershipMessage }),
          });
          return { recipient, id: data.id, held: data.status === "held_for_quality_assessment" };
        } catch (error) {
          return {
            recipient,
            failed: true,
            code: error.details?.metaCode,
            subcode: error.details?.metaSubcode,
            stage: error.details?.stage,
            callableCode: error.code,
          };
        }
      })));
    } finally {
      setSending(false);
    }
  }

  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Title level={3}>WhatsApp</Typography.Title>
      <label htmlFor="whatsapp-test-recipients">{t("WHATSAPP_TEST_RECIPIENTS")}</label>
      <Input.TextArea
        id="whatsapp-test-recipients"
        value={destinations}
        onChange={(event) => {
          setDestinations(event.target.value);
          setInvalid(false);
          setResults([]);
        }}
        disabled={sending}
        rows={2}
        maxLength={250}
        aria-describedby="whatsapp-test-recipient-help"
      />
      <Typography.Text id="whatsapp-test-recipient-help" type="secondary">
        {t("WHATSAPP_TEST_RECIPIENT_HELP")}
      </Typography.Text>
      {invalid && <Alert type="error" showIcon message={t("WHATSAPP_TEST_INVALID_RECIPIENTS")} />}
      <label htmlFor="whatsapp-test-leadership-message">{t("WHATSAPP_TEST_LEADERSHIP_MESSAGE")}</label>
      <Input
        id="whatsapp-test-leadership-message"
        value={leadershipMessage}
        onChange={(event) => setLeadershipMessage(event.target.value)}
        maxLength={300}
        disabled={sending}
      />
      <Space wrap>
        <Button onClick={() => sendTest()} loading={sending} disabled={sending}>
          {t("WHATSAPP_TEST_SEND")}
        </Button>
        <Button onClick={() => sendTest("dailySummary")} loading={sending} disabled={sending}>
          {t("WHATSAPP_TEST_SEND_DAILY_SUMMARY")}
        </Button>
        <Button onClick={() => sendTest("dailyChart")} loading={sending} disabled={sending}>
          {t("WHATSAPP_TEST_SEND_DAILY_CHART")}
        </Button>
      </Space>
      {results.map(({ recipient, id, held, failed, code, subcode, stage, callableCode }) => {
        const status = failed ? "ERROR" : held ? "HELD" : "ACCEPTED";
        const metaError = code ? `Meta: ${code}${subcode ? ` / ${subcode}` : ""}` : undefined;
        const diagnostic = [stage, metaError || callableCode].filter(Boolean).join(" · ");
        return (
          <Alert
            key={recipient || "default"}
            showIcon
            type={failed ? "error" : held ? "warning" : "info"}
            message={recipient ? `+${recipient} · ${t(`WHATSAPP_TEST_${status}`)}` : t(`WHATSAPP_TEST_${status}`)}
            description={id || diagnostic}
          />
        );
      })}
    </Space>
  );
}
