/* eslint-disable */
import React, { useMemo, useRef, useState } from "react";
import {
  Card,
  Typography,
  Form,
  Select,
  Input,
  Space,
  Button,
  message,
} from "antd";
import { QRCodeSVG } from "qrcode.react";
import { auth } from "../../../helpers/firebaseConfig";

const { Title, Paragraph, Text } = Typography;

const DEFAULT_DEVICE_ID = "scanner_pi_01";

const CLOUD_QR_ENDPOINT =
  "https://us-central1-alfarero-478ad.cloudfunctions.net/generateScannerCloudQr";

const ScannerQrGenerator = ({ stations = [], locations = [], initialAssignment, t }) => {
  const [qrType, setQrType] = useState("station_config");

  const initialLocation = initialAssignment?.locationId || "";
  const initialStation = initialAssignment?.stationId || "";
  const [locationId, setLocationId] = useState(initialLocation);
  const [stationId, setStationId] = useState(initialStation);
  const [roomId, setRoomId] = useState(
    initialStation ? `${initialLocation}_${initialStation}_room_1` : "",
  );
  const [deviceId, setDeviceId] = useState(
    initialStation ? `scanner_${initialLocation}_${initialStation}_01` : DEFAULT_DEVICE_ID,
  );

  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [security, setSecurity] = useState("wpa-psk");

  const [generatedQrValue, setGeneratedQrValue] = useState("");
  const [loadingGeneratedQr, setLoadingGeneratedQr] = useState(false);
  const generatedQrRequestId = useRef(0);

  const beginGeneratedQrRequest = () => {
    const requestId = generatedQrRequestId.current + 1;
    generatedQrRequestId.current = requestId;
    setLoadingGeneratedQr(true);
    setGeneratedQrValue("");
    return requestId;
  };

  const acceptGeneratedQrResponse = (requestId, value) => {
    if (requestId !== generatedQrRequestId.current) return false;
    setGeneratedQrValue(value);
    return true;
  };

  const finishGeneratedQrRequest = (requestId) => {
    if (requestId === generatedQrRequestId.current) {
      setLoadingGeneratedQr(false);
    }
  };

  const locationOptions = useMemo(() => {
    return (locations || [])
      .filter((loc) => loc?.id || loc?.value || loc?.location_id)
      .map((loc) => {
        const value = loc.id || loc.value || loc.location_id;

        return {
          value,
          label: loc.name || loc.label || loc.location_name || value,
        };
      });
  }, [locations]);

  const stationOptions = useMemo(() => {
    return (stations || [])
      .filter((s) => s?.station_type || s?.value || s?.id)
      .map((s) => {
        const value = s.station_type || s.value || s.id;

        return {
          value,
          label: t ? t(value) : value,
        };
      });
  }, [stations, t]);

  const locationDisplayValue = useMemo(() => {
    if (!locationId) return "";
    const selected = locationOptions.find((option) => option.value === locationId);
    const name = selected?.label;
    return name && name !== locationId ? `${locationId} (${name})` : locationId;
  }, [locationId, locationOptions]);

  const qrTypeOptions = [
    {
      value: "station_config",
      label: t ? t("SCANNER_QR_TYPE_STATION") : "Station Configuration",
    },
    {
      value: "wifi_config",
      label: t ? t("SCANNER_QR_TYPE_WIFI") : "WiFi Configuration",
    },
    {
      value: "cloud_config",
      label: t ? t("SCANNER_QR_TYPE_CLOUD") : "Cloud Configuration",
    },
    {
      value: "show_identity",
      label: t ? t("SCANNER_QR_TYPE_SHOW_IDENTITY") : "Show Scanner Identity",
    },
  ];

  const handleStationChange = (value) => {
    setStationId(value);

    setRoomId((prev) => {
      if (!prev || /_room_\d+$/.test(prev)) {
        return locationId ? `${locationId}_${value}_room_1` : `${value}_room_1`;
      }

      return prev;
    });

    setDeviceId((prev) => {
      if (
        !prev ||
        prev === DEFAULT_DEVICE_ID ||
        /^scanner_.*_\d+$/.test(prev)
      ) {
        return locationId
          ? `scanner_${locationId}_${value}_01`
          : `scanner_${value}_01`;
      }

      return prev;
    });
  };

  const handleLocationChange = (value) => {
    setLocationId(value);

    setRoomId((prev) => {
      if (!stationId) return prev;

      if (!prev || /_room_\d+$/.test(prev)) {
        return `${value}_${stationId}_room_1`;
      }

      return prev;
    });

    setDeviceId((prev) => {
      if (
        !stationId ||
        !prev ||
        prev === DEFAULT_DEVICE_ID ||
        /^scanner_.*_\d+$/.test(prev)
      ) {
        return stationId ? `scanner_${value}_${stationId}_01` : prev;
      }

      return prev;
    });
  };

  const localPayloadObject = useMemo(
    () =>
      qrType === "show_identity"
        ? { kind: "show_identity", version: 1, payload: {} }
        : null,
    [qrType],
  );

  const qrValue = useMemo(() => {
    if (qrType !== "show_identity") {
      return generatedQrValue;
    }

    if (!localPayloadObject) return "";

    return `MMCFG:${JSON.stringify(localPayloadObject)}`;
  }, [qrType, generatedQrValue, localPayloadObject]);

  let printTitle;

  if (qrType === "cloud_config") {
    printTitle = t
      ? t("SCANNER_QR_PRINT_TITLE_CLOUD")
      : "Scanner Cloud Configuration";
  } else if (qrType === "wifi_config") {
    printTitle = t
      ? t("SCANNER_QR_PRINT_TITLE_WIFI")
      : "Scanner WiFi Configuration";
  } else if (qrType === "show_identity") {
    printTitle = t
      ? t("SCANNER_QR_PRINT_TITLE_IDENTITY")
      : "Show Scanner Identity";
  } else {
    printTitle = t
      ? t("SCANNER_QR_PRINT_TITLE")
      : "Scanner Station Configuration";
  }

  let printSubtitle;

  if (qrType === "cloud_config") {
    printSubtitle = t
      ? t("SCANNER_QR_PRINT_SUBTITLE_CLOUD")
      : "Scan this code to configure the scanner cloud connection.";
  } else if (qrType === "wifi_config") {
    printSubtitle = t
      ? t("SCANNER_QR_PRINT_SUBTITLE_WIFI")
      : "Scan this code to configure the scanner WiFi settings.";
  } else if (qrType === "show_identity") {
    printSubtitle = t
      ? t("SCANNER_QR_PRINT_SUBTITLE_IDENTITY")
      : "Scan this code to show device identity, IP address, and health URL on the Pi display.";
  } else {
    printSubtitle = t
      ? t("SCANNER_QR_PRINT_SUBTITLE")
      : "Scan this code to configure the scanner station settings.";
  }

  const canGenerateStationQr =
    !!locationId && !!stationId && !!roomId && !!deviceId;

  const canGenerateWifiQr = !!ssid && password !== "";

  const canPrint = !!qrValue;

  const getAuthHeaders = async () => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("Authentication required");
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  const fetchCloudQr = async () => {
    const requestId = beginGeneratedQrRequest();
    try {
      const response = await fetch(CLOUD_QR_ENDPOINT, {
        method: "POST",
        headers: await getAuthHeaders(),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok || !data?.qrValue) {
        throw new Error(data?.error || "Failed to generate cloud QR");
      }

      if (!acceptGeneratedQrResponse(requestId, data.qrValue)) return;

      message.success(
        t ? t("SCANNER_QR_CLOUD_GENERATED") : "Cloud QR generated.",
      );
    } catch (err) {
      console.error(err);

      message.error(
        t
          ? t("SCANNER_QR_CLOUD_GENERATE_ERROR")
          : "Failed to generate cloud QR.",
      );
    } finally {
      finishGeneratedQrRequest(requestId);
    }
  };

  const fetchStationQr = async () => {
    if (!canGenerateStationQr) {
      message.warning(
        t
          ? t("SCANNER_QR_FILL_FIELDS")
          : "Select a location and station, then complete the fields.",
      );

      return;
    }

    const requestId = beginGeneratedQrRequest();
    try {

      const response = await fetch(CLOUD_QR_ENDPOINT, {
        method: "POST",
        headers: await getAuthHeaders(),
        body: JSON.stringify({
          kind: "station_config",
          location_id: locationId,
          room_id: roomId,
          station_id: stationId,
          device_id: deviceId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data?.ok || !data?.qrValue) {
        throw new Error(data?.error || "Failed to generate station QR");
      }

      if (!acceptGeneratedQrResponse(requestId, data.qrValue)) return;

      message.success(
        t ? t("SCANNER_QR_STATION_GENERATED") : "Station QR generated.",
      );
    } catch (err) {
      console.error(err);

      message.error(
        t
          ? t("SCANNER_QR_STATION_GENERATE_ERROR")
          : "Failed to generate station QR.",
      );
    } finally {
      finishGeneratedQrRequest(requestId);
    }
  };

  const fetchWifiQr = async () => {
    if (!canGenerateWifiQr) {
      message.warning(
        t ? t("SCANNER_QR_FILL_FIELDS") : "Complete the Wi-Fi fields first.",
      );
      return;
    }

    const requestId = beginGeneratedQrRequest();
    try {

      const response = await fetch(CLOUD_QR_ENDPOINT, {
        method: "POST",
        headers: await getAuthHeaders(),
        body: JSON.stringify({
          kind: "wifi_config",
          ssid,
          password,
          security,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.ok || !data?.qrValue) {
        throw new Error(data?.error || "Failed to generate Wi-Fi QR");
      }
      acceptGeneratedQrResponse(requestId, data.qrValue);
    } catch (err) {
      console.error(err);
      message.error(
        t
          ? t("SCANNER_QR_WIFI_GENERATE_ERROR")
          : "Failed to generate Wi-Fi QR.",
      );
    } finally {
      finishGeneratedQrRequest(requestId);
    }
  };

  const handlePrint = () => {
    if (!qrValue) {
      message.warning(
        t
          ? t("SCANNER_QR_NOT_READY")
          : "Generate or complete the QR configuration first.",
      );

      return;
    }

    const qrSvg = document.getElementById("scanner-qr-svg")?.outerHTML || "";

    const printWindow = window.open("", "_blank", "width=900,height=1200");

    if (!printWindow) return;

    let detailHtml;

    if (qrType === "cloud_config") {
      detailHtml = `
        <div class="note">
          ${
            t
              ? t("SCANNER_QR_PRINT_NOTE_CLOUD")
              : "Sensitive QR. Do not leave printed copies unattended."
          }
        </div>
      `;
    } else if (qrType === "wifi_config") {
      detailHtml = `
        <div class="field">
          <span class="label">${t ? t("SCANNER_QR_WIFI_SSID") : "SSID"}:</span>
          ${ssid}
        </div>

        <div class="field">
          <span class="label">${t ? t("SCANNER_QR_WIFI_SECURITY") : "Security"}:</span>
          ${security}
        </div>
      `;
    } else if (qrType === "show_identity") {
      detailHtml = `
        <div class="note">
          ${
            t
              ? t("SCANNER_QR_PRINT_NOTE_IDENTITY")
              : "Scan this QR with the scanner to show the Pi identity, IP address, software version, and health URL on the display."
          }
        </div>
      `;
    } else {
      detailHtml = `
        <div class="field">
          <span class="label">${t ? t("SCANNER_QR_LOCATION_ID") : "Location"}:</span>
          ${locationDisplayValue}
        </div>

        <div class="field">
          <span class="label">${t ? t("SCANNER_QR_STATION_ID") : "Station"}:</span>
          ${stationId}
        </div>

        <div class="field">
          <span class="label">${t ? t("SCANNER_QR_ROOM_ID") : "Room ID"}:</span>
          ${roomId}
        </div>

        <div class="field">
          <span class="label">${t ? t("SCANNER_QR_DEVICE_ID") : "Device ID"}:</span>
          ${deviceId}
        </div>
      `;
    }

    const showRawPayload = false;

    const html = `
      <html>
        <head>
          <title>Scanner QR</title>

          <style>
            @page {
              size: letter portrait;
              margin: 0.5in;
            }

            body {
              font-family: Arial, Helvetica, sans-serif;
              color: #000;
              margin: 0;
              padding: 0;
            }

            .page {
              width: 100%;
              max-width: 8in;
              margin: 0 auto;
              padding: 0.25in;
              box-sizing: border-box;
            }

            .title {
              text-align: center;
              font-size: 24px;
              font-weight: 700;
              margin-bottom: 8px;
            }

            .subtitle {
              text-align: center;
              font-size: 14px;
              margin-bottom: 24px;
            }

            .qr-wrap {
              display: flex;
              justify-content: center;
              margin-bottom: 24px;
            }

            .qr-box {
              border: 1px solid #ccc;
              border-radius: 12px;
              padding: 20px;
              display: inline-block;
              background: #fff;
            }

            .field {
              margin-bottom: 12px;
              font-size: 16px;
            }

            .label {
              font-weight: 700;
            }

            .payload-label {
              font-weight: 700;
              margin-top: 20px;
              margin-bottom: 8px;
            }

            .payload {
              background: #f7f7f7;
              border: 1px solid #ccc;
              border-radius: 8px;
              padding: 12px;
              word-break: break-all;
              font-family: monospace;
              font-size: 12px;
              line-height: 1.5;
            }

            .note {
              text-align: center;
              color: #666;
              margin-top: 20px;
              font-size: 13px;
            }

            svg {
              display: block;
            }
          </style>
        </head>

        <body>
          <div class="page">
            <div class="title">${printTitle}</div>

            <div class="subtitle">${printSubtitle}</div>

            <div class="qr-wrap">
              <div class="qr-box">${qrSvg}</div>
            </div>

            ${detailHtml}

            ${
              showRawPayload
                ? `
              <div class="payload-label">
                ${t ? t("SCANNER_QR_RAW_PAYLOAD") : "Raw Payload"}:
              </div>

              <div class="payload">${qrValue}</div>
            `
                : ""
            }
          </div>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();

    printWindow.focus();

    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 300);
  };

  let previewDetail;

  if (qrType === "cloud_config") {
    previewDetail = (
      <Paragraph type="secondary" style={{ textAlign: "center" }}>
        {t
          ? t("SCANNER_QR_PRINT_NOTE_CLOUD")
          : "Sensitive QR. Do not leave printed copies unattended."}
      </Paragraph>
    );
  } else if (qrType === "wifi_config") {
    previewDetail = (
      <>
        <div style={{ marginBottom: 12 }}>
          <Text strong>{t ? t("SCANNER_QR_WIFI_SSID") : "SSID"}:</Text>{" "}
          <Text>{ssid}</Text>
        </div>

        <div style={{ marginBottom: 20 }}>
          <Text strong>{t ? t("SCANNER_QR_WIFI_SECURITY") : "Security"}:</Text>{" "}
          <Text>{security}</Text>
        </div>

        <Paragraph
          type="secondary"
          style={{ marginTop: 20, textAlign: "center" }}
        >
          {t
            ? t("SCANNER_QR_PRINT_NOTE_WIFI")
            : "This QR contains WiFi credentials. Handle it carefully."}
        </Paragraph>
      </>
    );
  } else if (qrType === "show_identity") {
    previewDetail = (
      <Paragraph type="secondary" style={{ textAlign: "center" }}>
        {t
          ? t("SCANNER_QR_PRINT_NOTE_IDENTITY")
          : "Scan this QR to show the scanner identity, IP address, software version, and health URL on the Pi display."}
      </Paragraph>
    );
  } else {
    previewDetail = (
      <>
        <div style={{ marginBottom: 12 }}>
          <Text strong>{t ? t("SCANNER_QR_LOCATION_ID") : "Location"}:</Text>{" "}
          <Text>{locationDisplayValue}</Text>
        </div>

        <div style={{ marginBottom: 12 }}>
          <Text strong>{t ? t("SCANNER_QR_STATION_ID") : "Station"}:</Text>{" "}
          <Text>{stationId}</Text>
        </div>

        <div style={{ marginBottom: 12 }}>
          <Text strong>{t ? t("SCANNER_QR_ROOM_ID") : "Room ID"}:</Text>{" "}
          <Text>{roomId}</Text>
        </div>

        <div style={{ marginBottom: 20 }}>
          <Text strong>{t ? t("SCANNER_QR_DEVICE_ID") : "Device ID"}:</Text>{" "}
          <Text>{deviceId}</Text>
        </div>

        <Paragraph
          type="secondary"
          style={{ marginTop: 20, textAlign: "center" }}
        >
          {t
            ? t("SCANNER_QR_PRINT_NOTE")
            : "This QR is intended for station/device assignment only and does not include secrets."}
        </Paragraph>
      </>
    );
  }

  return (
    <Card style={{ marginBottom: 16 }}>
      <Title level={3} style={{ marginBottom: 16 }}>
        {t ? t("SCANNER_QR_GENERATOR_TITLE") : "Scanner QR Generator"}
      </Title>

      <Paragraph type="secondary">
        {t
          ? t("SCANNER_QR_GENERATOR_DESCRIPTION")
          : "Generate QR codes for scanner configuration."}
      </Paragraph>

      <Form layout="vertical">
        <Form.Item label={t ? t("SCANNER_QR_TYPE") : "QR Type"} required>
          <Select
            value={qrType}
            onChange={(value) => {
              generatedQrRequestId.current += 1;
              setQrType(value);
              setGeneratedQrValue("");
              setLoadingGeneratedQr(false);
            }}
            options={qrTypeOptions}
          />
        </Form.Item>

        {qrType === "station_config" && (
          <>
            <Form.Item
              label={t ? t("SCANNER_QR_LOCATION_ID") : "Location"}
              required
            >
              <Select
                placeholder={
                  t ? t("SCANNER_QR_LOCATION_PLACEHOLDER") : "Select a location"
                }
                value={locationId || undefined}
                onChange={handleLocationChange}
                options={locationOptions}
                showSearch
                optionFilterProp="label"
              />
            </Form.Item>

            <Form.Item
              label={t ? t("SCANNER_QR_STATION_ID") : "Station"}
              required
            >
              <Select
                placeholder={
                  t ? t("SCANNER_QR_STATION_PLACEHOLDER") : "Select a station"
                }
                value={stationId || undefined}
                onChange={handleStationChange}
                options={stationOptions}
                showSearch
                optionFilterProp="label"
              />
            </Form.Item>

            <Form.Item label={t ? t("SCANNER_QR_ROOM_ID") : "Room ID"} required>
              <Input
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="z3_nur_room_1"
              />
            </Form.Item>

            <Form.Item
              label={t ? t("SCANNER_QR_DEVICE_ID") : "Device ID"}
              required
            >
              <Input
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="scanner_z3_nur_01"
              />
            </Form.Item>

            <Space orientation="vertical" size="middle">
              <Button
                onClick={fetchStationQr}
                loading={loadingGeneratedQr}
                disabled={!canGenerateStationQr}
              >
                {t ? t("SCANNER_QR_GENERATE_STATION") : "Generate Station QR"}
              </Button>

              {generatedQrValue && (
                <Text type="success">
                  {t ? t("SCANNER_QR_STATION_READY") : "QR ready to print."}
                </Text>
              )}
            </Space>
          </>
        )}

        {qrType === "wifi_config" && (
          <>
            <Form.Item label={t ? t("SCANNER_QR_WIFI_SSID") : "SSID"} required>
              <Input
                value={ssid}
                onChange={(e) => setSsid(e.target.value)}
                placeholder="ClinicWiFi"
              />
            </Form.Item>

            <Form.Item
              label={t ? t("SCANNER_QR_WIFI_PASSWORD") : "Password"}
              required
            >
              <Input.Password
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="WiFi password"
              />
            </Form.Item>

            <Form.Item
              label={t ? t("SCANNER_QR_WIFI_SECURITY") : "Security"}
              required
            >
              <Select
                value={security}
                onChange={setSecurity}
                options={[{ value: "wpa-psk", label: "WPA-PSK" }]}
              />
            </Form.Item>

            <Button
              onClick={fetchWifiQr}
              loading={loadingGeneratedQr}
              disabled={!canGenerateWifiQr}
            >
              {t ? t("SCANNER_QR_GENERATE_WIFI") : "Generate Wi-Fi QR"}
            </Button>
          </>
        )}

        {qrType === "cloud_config" && (
          <Space orientation="vertical" size="middle">
            <Button onClick={fetchCloudQr} loading={loadingGeneratedQr}>
              {t ? t("SCANNER_QR_GENERATE_CLOUD") : "Generate Cloud QR"}
            </Button>

            {generatedQrValue && (
              <Text type="success">
                {t ? t("SCANNER_QR_CLOUD_READY") : "QR ready to print."}
              </Text>
            )}
          </Space>
        )}
      </Form>

      {canPrint ? (
        <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
          <Space>
            <Button type="primary" onClick={handlePrint}>
              {t ? t("SCANNER_QR_PRINT") : "Print QR"}
            </Button>
          </Space>

          <div
            style={{
              background: "#fff",
              border: "1px solid #d9d9d9",
              borderRadius: 8,
              padding: 24,
            }}
          >
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <Title level={2} style={{ marginBottom: 8 }}>
                {printTitle}
              </Title>

              <Paragraph style={{ marginBottom: 0 }}>{printSubtitle}</Paragraph>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginBottom: 24,
              }}
            >
              <div
                style={{
                  background: "#fff",
                  padding: 20,
                  border: "1px solid #d9d9d9",
                  borderRadius: 12,
                }}
              >
                <QRCodeSVG
                  key={`${qrType}:${qrValue}`}
                  id="scanner-qr-svg"
                  value={qrValue}
                  size={320}
                />
              </div>
            </div>

            <div style={{ maxWidth: 700, margin: "0 auto" }}>
              {previewDetail}
            </div>
          </div>
        </Space>
      ) : (
        <Paragraph type="secondary">
          {qrType === "cloud_config"
            ? generatedQrValue
              ? t
                ? t("SCANNER_QR_CLOUD_READY")
                : "QR ready to print."
              : t
                ? t("SCANNER_QR_CLOUD_NOT_READY")
                : "Generate the cloud QR before printing."
            : qrType === "station_config"
              ? generatedQrValue
                ? t
                  ? t("SCANNER_QR_STATION_READY")
                  : "QR ready to print."
                : t
                  ? t("SCANNER_QR_FILL_FIELDS")
                  : "Select a location and station, then complete the fields to generate a QR code."
              : qrType === "show_identity"
                ? t
                  ? t("SCANNER_QR_IDENTITY_READY")
                  : "Identity QR is ready to print."
                : t
                  ? t("SCANNER_QR_FILL_FIELDS")
                  : "Complete the fields to generate a QR code."}
        </Paragraph>
      )}
    </Card>
  );
};

export default ScannerQrGenerator;
