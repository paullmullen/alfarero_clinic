import React, { Suspense, useState, useEffect } from "react";
import {
  Row,
  Col,
  Alert,
  Typography,
  Input,
  InputNumber,
  Select,
  Space,
  Button,
  Switch,
} from "antd";
import { HexColorPicker } from "react-colorful";
import AutoPrintStations from "./AutoPrintStations";
import LocationPicker from "../../../components/LocationPicker";
import FormField from "../../../components/FormField";

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const DEFAULT_PRINTING = {
  format: "letter",
  printServerHost: "",
  printServerPort: 3333,
  ticketPrinterHost: "",
  ticketPrinterPort: 9100,
};

const buildServerUrl = (host = "", port = 3333) => {
  const cleanHost = String(host || "").trim();
  const cleanPort = Number(port || 3333);

  if (!cleanHost) return "";

  return `http://${cleanHost}:${cleanPort}`;
};

const buildHostPort = (host = "", port = 9100) => {
  const cleanHost = String(host || "").trim();
  const cleanPort = Number(port || 9100);

  if (!cleanHost) return "";

  return `${cleanHost}:${cleanPort}`;
};

const getPrinting = (location = {}) => ({
  ...DEFAULT_PRINTING,
  ...(location.printing || {}),
  printServerPort: Number(location.printing?.printServerPort || 3333),
  ticketPrinterPort: Number(location.printing?.ticketPrinterPort || 9100),
});

export default function LocationsManager({
  locations,
  onUpdate,
  onAddLocation,
  stations,
  autoPrintStations = stations,
  t,
}) {
  const [selectedLocationId, setSelectedLocationId] = useState(null);
  const selectedLocation = locations.find(({ id }) => id === selectedLocationId) ?? locations[0];
  const [draftNames, setDraftNames] = useState({});
  const [draftMessages, setDraftMessages] = useState({});
  const [draftPrintFormats, setDraftPrintFormats] = useState({});
  const [draftPrintServerHosts, setDraftPrintServerHosts] = useState({});
  const [draftPrintServerPorts, setDraftPrintServerPorts] = useState({});
  const [draftPrinterHosts, setDraftPrinterHosts] = useState({});
  const [draftPrinterPorts, setDraftPrinterPorts] = useState({});
  const [printerTestResults, setPrinterTestResults] = useState({});
  const [testingPrinterIds, setTestingPrinterIds] = useState({});

  useEffect(() => {
    const nextNames = {};
    const nextMessages = {};
    const nextFormats = {};
    const nextPrintServerHosts = {};
    const nextPrintServerPorts = {};
    const nextPrinterHosts = {};
    const nextPrinterPorts = {};

    for (const loc of locations) {
      const printing = getPrinting(loc);

      nextNames[loc.id] = loc.name || "";
      nextMessages[loc.id] = loc.message || "";
      nextFormats[loc.id] = printing.format || "letter";
      nextPrintServerHosts[loc.id] = printing.printServerHost || "";
      nextPrintServerPorts[loc.id] = printing.printServerPort || 3333;
      nextPrinterHosts[loc.id] = printing.ticketPrinterHost || "";
      nextPrinterPorts[loc.id] = printing.ticketPrinterPort || 9100;
    }

    setDraftNames(nextNames);
    setDraftMessages(nextMessages);
    setDraftPrintFormats(nextFormats);
    setDraftPrintServerHosts(nextPrintServerHosts);
    setDraftPrintServerPorts(nextPrintServerPorts);
    setDraftPrinterHosts(nextPrinterHosts);
    setDraftPrinterPorts(nextPrinterPorts);
  }, [locations]);

  const commitName = (location) => {
    const draft = (draftNames[location.id] ?? "").trimEnd();
    const current = location.name || "";
    if (draft !== current) {
      onUpdate(location.id, "name", draft);
    }
  };

  const commitMessage = (location) => {
    const draft = (draftMessages[location.id] ?? "").trim();
    const current = (location.message || "").trim();
    if (draft !== current) {
      onUpdate(location.id, "message", draft);
    }
  };

  const commitPrinting = (location, patch) => {
    const currentPrinting = getPrinting(location);

    const nextPrinting = {
      ...currentPrinting,
      ...patch,
    };

    delete nextPrinting.serverUrl;

    onUpdate(location.id, "printing", nextPrinting);
  };

  const commitPrintFormat = (location, nextValue = null) => {
    const draft = nextValue || draftPrintFormats[location.id] || "letter";
    const current = getPrinting(location).format || "letter";

    if (draft !== current) {
      commitPrinting(location, { format: draft });
    }
  };

  const commitPrintServerHost = (location) => {
    const draft = (draftPrintServerHosts[location.id] ?? "").trim();
    const current = getPrinting(location).printServerHost || "";

    if (draft !== current) {
      commitPrinting(location, { printServerHost: draft });
    }
  };

  const commitPrintServerPort = (location, nextValue = null) => {
    const draft = Number(
      nextValue || draftPrintServerPorts[location.id] || 3333,
    );
    const current = Number(getPrinting(location).printServerPort || 3333);

    if (draft !== current) {
      commitPrinting(location, { printServerPort: draft });
    }
  };

  const commitPrinterHost = (location) => {
    const draft = (draftPrinterHosts[location.id] ?? "").trim();
    const current = getPrinting(location).ticketPrinterHost || "";

    if (draft !== current) {
      commitPrinting(location, { ticketPrinterHost: draft });
    }
  };

  const commitPrinterPort = (location, nextValue = null) => {
    const draft = Number(nextValue || draftPrinterPorts[location.id] || 9100);
    const current = Number(getPrinting(location).ticketPrinterPort || 9100);

    if (draft !== current) {
      commitPrinting(location, { ticketPrinterPort: draft });
    }
  };

  const testPrinterPort = async (
    locationId,
    serverUrl,
    configuredHost,
    configuredPort,
  ) => {
    const printerHost = String(configuredHost || "").trim();
    const printerPort = Number(configuredPort || 9100);

    if (!serverUrl) {
      setPrinterTestResults((prev) => ({
        ...prev,
        [locationId]: { type: "error", key: "TICKET_PRINTER_TEST_NO_SERVER" },
      }));
      return;
    }

    if (!printerHost) {
      setPrinterTestResults((prev) => ({
        ...prev,
        [locationId]: { type: "error", key: "TICKET_PRINTER_TEST_NO_PRINTER" },
      }));
      return;
    }

    setTestingPrinterIds((prev) => ({ ...prev, [locationId]: true }));
    setPrinterTestResults((prev) => ({
      ...prev,
      [locationId]: { type: "info", key: "TICKET_PRINTER_TEST_RUNNING" },
    }));

    try {
      const response = await fetch(`${serverUrl}/printer-status`, {
        cache: "no-store",
      });

      if (response.status === 404) {
        setPrinterTestResults((prev) => ({
          ...prev,
          [locationId]: {
            type: "error",
            key: "TICKET_PRINTER_TEST_UNSUPPORTED",
          },
        }));
        return;
      }

      let result;
      try {
        result = await response.json();
      } catch {
        result = null;
      }

      if (!response.ok || result?.service !== "multimedica-local-print-server") {
        setPrinterTestResults((prev) => ({
          ...prev,
          [locationId]: {
            type: "error",
            key: "TICKET_PRINTER_TEST_UNSUPPORTED",
          },
        }));
        return;
      }

      if (!result.printer_host_configured || !result.printer_host) {
        setPrinterTestResults((prev) => ({
          ...prev,
          [locationId]: {
            type: "error",
            key: "TICKET_PRINTER_TEST_NOT_CONFIGURED",
          },
        }));
        return;
      }

      const expectedHost = printerHost.toLowerCase();
      const serverHost = String(result.printer_host).trim().toLowerCase();
      const expectedTarget = `${printerHost}:${printerPort}`;
      const serverTarget = `${result.printer_host}:${result.printer_port}`;

      if (expectedHost !== serverHost || printerPort !== Number(result.printer_port)) {
        setPrinterTestResults((prev) => ({
          ...prev,
          [locationId]: {
            type: "warning",
            key: "TICKET_PRINTER_TEST_TARGET_MISMATCH",
            values: { expectedTarget, serverTarget },
          },
        }));
        return;
      }

      if (result.reachable) {
        setPrinterTestResults((prev) => ({
          ...prev,
          [locationId]: {
            type: "success",
            key: "TICKET_PRINTER_TEST_SUCCESS",
            values: { target: serverTarget },
          },
        }));
        return;
      }

      setPrinterTestResults((prev) => ({
        ...prev,
        [locationId]: {
          type: "error",
          key: "TICKET_PRINTER_TEST_FAILED",
          values: {
            target: serverTarget,
            error: result.error || "connection_failed",
          },
        },
      }));
    } catch {
      setPrinterTestResults((prev) => ({
        ...prev,
        [locationId]: {
          type: "error",
          key: "TICKET_PRINTER_TEST_SERVER_UNREACHABLE",
        },
      }));
    } finally {
      setTestingPrinterIds((prev) => ({ ...prev, [locationId]: false }));
    }
  };

  const isActive = (location) => {
    return location.active !== false;
  };

  return (
    <>
      <Title level={3}>{t("LOCATIONS") || "Locations"}</Title>
      <Paragraph>
        {t("MANAGE_LOCATIONS") ||
          "Manage location names, colors, stations, GPS coordinates."}
      </Paragraph>

      <Select
        aria-label={t("ADMIN_SELECT_LOCATION")}
        placeholder={t("ADMIN_SELECT_LOCATION")}
        value={selectedLocation?.id}
        options={locations.map(({ id, name }) => ({ value: id, label: name || id }))}
        onChange={setSelectedLocationId}
        style={{ width: "100%", maxWidth: 360, marginBottom: 16 }}
      />
      <Row gutter={[16, 16]}>
        {(selectedLocation ? [selectedLocation] : []).map((location) => {
          const printFormat = draftPrintFormats[location.id] || "letter";
          const printServerHost = draftPrintServerHosts[location.id] || "";
          const printServerPort = draftPrintServerPorts[location.id] || 3333;
          const printServerUrlPreview = buildServerUrl(
            printServerHost,
            printServerPort,
          );
          const ticketPrinterHost = draftPrinterHosts[location.id] || "";
          const ticketPrinterPort = draftPrinterPorts[location.id] || 9100;

          const ticketPrinterPreview = buildHostPort(
            ticketPrinterHost,
            ticketPrinterPort,
          );

          return (
            <Col key={location.id} span={24}>
              <div style={styles.card}>
                <Space direction="vertical" style={{ width: "100%" }} size={32}>
                  <div style={styles.topRow}>
                    <Space size="small">
                      <Switch
                        checked={isActive(location)}
                        onChange={(checked) =>
                          onUpdate(location.id, "active", checked)
                        }
                      />
                      <Text type={isActive(location) ? "success" : "secondary"}>
                        {isActive(location)
                          ? t("ACTIVE") || "Active"
                          : t("INACTIVE") || "Inactive"}
                      </Text>
                    </Space>
                  </div>

                  <FormField label={t("NAME") || "Name"}>
                    <Input
                      value={draftNames[location.id] ?? location.name ?? ""}
                      onChange={(e) =>
                        setDraftNames((prev) => ({
                          ...prev,
                          [location.id]: e.target.value,
                        }))
                      }
                      onBlur={() => commitName(location)}
                      onPressEnter={() => commitName(location)}
                    />
                  </FormField>

                  <FormField
                    label={t("BACKGROUND_COLOR") || "Background Color"}
                  >
                    <div style={styles.colorRow}>
                      <HexColorPicker
                        color={location.background_color}
                        onChange={(color) =>
                          onUpdate(location.id, "background_color", color)
                        }
                      />
                      <Input
                        value={location.background_color}
                        onChange={(e) =>
                          onUpdate(
                            location.id,
                            "background_color",
                            e.target.value,
                          )
                        }
                        style={styles.colorInput}
                      />
                    </div>
                  </FormField>

                  <FormField label={t("LOCATION") || "Coordinates"}>
                    <Suspense
                      fallback={<Text>Loading Location Picker...</Text>}
                    >
                      <LocationPicker
                        latitude={location.latitude}
                        longitude={location.longitude}
                        onChange={({ lat, lng }) => {
                          onUpdate(location.id, "latitude", lat);
                          onUpdate(location.id, "longitude", lng);
                        }}
                      />
                    </Suspense>
                  </FormField>

                  <Title level={4}>{t("ADMIN_TICKET_PRINTING")}</Title>
                  <FormField
                    label={t("PRINT_MESSAGE") || "Printed Ticket Message"}
                    help={
                      t("PRINT_MESSAGE_HELP") ||
                      "This message will appear on tickets printed for this location."
                    }
                  >
                    <TextArea
                      rows={4}
                      value={
                        draftMessages[location.id] ?? location.message ?? ""
                      }
                      onChange={(e) =>
                        setDraftMessages((prev) => ({
                          ...prev,
                          [location.id]: e.target.value,
                        }))
                      }
                      onBlur={() => commitMessage(location)}
                      placeholder={
                        t("PRINT_MESSAGE_PLACEHOLDER") ||
                        "Enter the printed ticket message for this location"
                      }
                    />
                  </FormField>

                  <FormField
                    label={t("PRINT_FORMAT") || "Print Format"}
                    help={
                      t("PRINT_FORMAT_HELP") ||
                      "Choose whether this location prints on letter paper, a receipt printer, or does not print tickets."
                    }
                  >
                    <Select
                      value={printFormat}
                      onChange={(value) => {
                        setDraftPrintFormats((prev) => ({
                          ...prev,
                          [location.id]: value,
                        }));
                        commitPrintFormat(location, value);
                      }}
                      options={[
                        {
                          value: "letter",
                          label: t("PRINT_LETTER") || "Letter (8.5 x 11)",
                        },
                        {
                          value: "ticket",
                          label: t("PRINT_TICKET") || "Receipt / POS Ticket",
                        },
                        {
                          value: "none",
                          label: t("PRINT_NONE") || "No print",
                        },
                      ]}
                    />
                  </FormField>

                  <AutoPrintStations
                    location={location}
                    stations={autoPrintStations}
                    onUpdate={onUpdate}
                    t={t}
                  />

                  {printFormat === "ticket" && (
                    <Space
                      direction="vertical"
                      style={{ width: "100%" }}
                      size={12}
                    >
                      <FormField
                        label={
                          t("PRINT_SERVER_HOST") ||
                          "Print Server Host / IP Address"
                        }
                        help={
                          t("PRINT_SERVER_HOST_HELP") ||
                          "The IP address or hostname of the computer running the local print server."
                        }
                      >
                        <Input
                          value={draftPrintServerHosts[location.id] ?? ""}
                          onChange={(e) =>
                            setDraftPrintServerHosts((prev) => ({
                              ...prev,
                              [location.id]: e.target.value,
                            }))
                          }
                          onBlur={() => commitPrintServerHost(location)}
                          onPressEnter={() => commitPrintServerHost(location)}
                          placeholder="10.122.21.162"
                        />
                      </FormField>

                      <FormField
                        label={t("PRINT_SERVER_PORT") || "Print Server Port"}
                        help={
                          t("PRINT_SERVER_PORT_HELP") ||
                          "The TCP port used by the local print server. Normally 3333."
                        }
                      >
                        <InputNumber
                          min={1}
                          max={65535}
                          value={draftPrintServerPorts[location.id] ?? 3333}
                          onChange={(value) => {
                            const nextValue = value || 3333;
                            setDraftPrintServerPorts((prev) => ({
                              ...prev,
                              [location.id]: nextValue,
                            }));
                            commitPrintServerPort(location, nextValue);
                          }}
                          style={{ width: "100%" }}
                        />
                      </FormField>

                      <Text type="secondary">
                        {t("PRINT_SERVER_URL_PREVIEW") ||
                          "Print server URL used by the app:"}{" "}
                        {printServerUrlPreview || "—"}
                      </Text>

                      <FormField
                        label={
                          t("TICKET_PRINTER_HOST") ||
                          "Ticket Printer Host / IP Address"
                        }
                        help={
                          t("TICKET_PRINTER_HOST_HELP") ||
                          "The IP address or hostname of the ESC/POS ticket printer for this location."
                        }
                      >
                        <Input
                          value={draftPrinterHosts[location.id] ?? ""}
                          onChange={(e) =>
                            setDraftPrinterHosts((prev) => ({
                              ...prev,
                              [location.id]: e.target.value,
                            }))
                          }
                          onBlur={() => commitPrinterHost(location)}
                          onPressEnter={() => commitPrinterHost(location)}
                          placeholder="10.122.21.138"
                        />
                      </FormField>

                      <FormField
                        label={
                          t("TICKET_PRINTER_PORT") || "Ticket Printer Port"
                        }
                        help={
                          t("TICKET_PRINTER_PORT_HELP") ||
                          "Most network ESC/POS printers use port 9100."
                        }
                      >
                        <InputNumber
                          min={1}
                          max={65535}
                          value={draftPrinterPorts[location.id] ?? 9100}
                          onChange={(value) => {
                            const nextValue = value || 9100;
                            setDraftPrinterPorts((prev) => ({
                              ...prev,
                              [location.id]: nextValue,
                            }));
                            commitPrinterPort(location, nextValue);
                          }}
                          style={{ width: "100%" }}
                        />
                      </FormField>

                      <Space direction="vertical" style={{ width: "100%" }}>
                        <Button
                          loading={Boolean(testingPrinterIds[location.id])}
                          disabled={!printServerUrlPreview || !ticketPrinterHost}
                          onClick={() =>
                            testPrinterPort(
                              location.id,
                              printServerUrlPreview,
                              ticketPrinterHost,
                              ticketPrinterPort,
                            )
                          }
                        >
                          {t("TICKET_PRINTER_TEST_BUTTON") ||
                            "Test printer connection"}
                        </Button>
                        {printerTestResults[location.id] && (
                          <Alert
                            showIcon
                            type={printerTestResults[location.id].type}
                            message={t(
                              printerTestResults[location.id].key,
                              printerTestResults[location.id].values,
                            )}
                          />
                        )}
                      </Space>

                      <Text type="secondary">
                        {t("TICKET_PRINTER_URL_PREVIEW") ||
                          "Ticket Printer URL used by the app:"}{" "}
                        {ticketPrinterPreview || "—"}
                      </Text>
                    </Space>
                  )}

                  <Title level={4}>{t("ADMIN_CARE_SETTINGS")}</Title>
                  <FormField label={t("stations") || "Stations"}>
                    <Select
                      mode="multiple"
                      value={location.stations}
                      onChange={(arr) => onUpdate(location.id, "stations", arr)}
                      placeholder={t("ADD_STATIONS") || "Add stations"}
                      options={stations.map((s) => ({
                        label: s.name,
                        value: s.id,
                      }))}
                    />
                  </FormField>
                </Space>
              </div>
            </Col>
          );
        })}
      </Row>

      <Button type="dashed" onClick={async () => {
        const id = await onAddLocation();
        if (id) setSelectedLocationId(id);
      }} style={{ marginTop: 16 }}>
        {t("ADD_LOCATION") || "Add Location"}
      </Button>
    </>
  );
}

const styles = {
  card: {
    border: "1px solid #f0f0f0",
    borderRadius: 8,
    padding: 16,
    background: "#fff",
  },
  topRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  colorRow: {
    marginTop: 2,
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    flexWrap: "wrap",
  },
  colorInput: {
    width: 140,
  },
};
