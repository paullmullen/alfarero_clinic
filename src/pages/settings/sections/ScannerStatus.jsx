import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Descriptions, Modal, Popconfirm, Select, Space, Table, Tag, Typography } from "antd";
import { collection, deleteField, doc, getDoc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { useTranslation } from "react-i18next";
import { firestore } from "../../../helpers/firebaseConfig";
import { useLocations } from "../hooks/useLocations";
import { useStations } from "../hooks/useStations";

const DEFAULT_INTERVAL_MS = 30 * 1000;
const APPROVED_RELEASE_URL =
  "https://raw.githubusercontent.com/paullmullen/multimedica-scanner/main/release-output/approved-production-release.json";
const SCAN_STATUS_LABELS = {
  in_process: "SCANNER_HISTORY_IN_PROCESS",
  patient_waiting: "SCANNER_HISTORY_PATIENT_WAITING",
  vacant: "SCANNER_HISTORY_VACANT",
};

function ScanHistory({ deviceId, formatDate, t }) {
  const [count, setCount] = useState(10);
  const [scans, setScans] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const recentScans = query(
      collection(firestore, "room_events"),
      where("device_id", "==", deviceId),
      where("event_type", "==", "scan_received"),
      orderBy("received_at", "desc"),
      limit(count),
    );
    const visitNames = new Map();
    let snapshotVersion = 0;
    const unsubscribe = onSnapshot(
      recentScans,
      async (snapshot) => {
        const version = ++snapshotVersion;
        const rows = await Promise.all(snapshot.docs.map(async (entry) => {
          const { received_at, room_id, station_id, ok, display_response, visit_id } = entry.data();
          const storedName = display_response?.patient?.name;
          let patientName = storedName && !["-", "—", "Paciente"].includes(storedName)
            ? storedName
            : null;
          if (!patientName && visit_id && !String(visit_id).includes("/")) {
            const visitId = String(visit_id);
            if (!visitNames.has(visitId)) {
              visitNames.set(visitId, getDoc(doc(firestore, "patients", visitId))
                .then((visit) => {
                  const patient = visit.data();
                  return patient?.patient_name || patient?.name || patient?.full_name || null;
                })
                .catch(() => {
                  visitNames.delete(visitId);
                  return null;
                }));
            }
            patientName = await visitNames.get(visitId);
          }
          return {
            key: entry.id,
            received_at,
            room_id,
            station_id,
            ok,
            patientName,
            status: display_response?.status?.code,
          };
        }));
        if (version === snapshotVersion) setScans(rows);
      },
      () => setLoadError(true),
    );
    return () => {
      snapshotVersion += 1;
      unsubscribe();
    };
  }, [deviceId, count]);

  const columns = [
    {
      title: t("SCANNER_HISTORY_RECEIVED"),
      dataIndex: "received_at",
      render: (time) => time?.toDate ? formatDate.format(time.toDate()) : "-",
    },
    { title: t("SCANNER_STATUS_ROOM"), dataIndex: "room_id", render: (room) => room || "-" },
    { title: t("SCANNER_STATUS_STATION"), dataIndex: "station_id", render: (station) => station || "-" },
    { title: t("SCANNER_HISTORY_PATIENT"), dataIndex: "patientName", render: (name) => name || "-" },
    {
      title: t("SCANNER_HISTORY_STATUS"),
      dataIndex: "status",
      render: (status) => Object.hasOwn(SCAN_STATUS_LABELS, status) ? t(SCAN_STATUS_LABELS[status]) : "-",
    },
    {
      title: t("SCANNER_HISTORY_RESULT"),
      dataIndex: "ok",
      render: (ok) => {
        if (ok === true) return <Tag color="green">{t("SCANNER_HISTORY_OK")}</Tag>;
        if (ok === false) return <Tag color="red">{t("SCANNER_HISTORY_FAILED")}</Tag>;
        return <Tag>{t("SCANNER_HISTORY_NO_RESULT")}</Tag>;
      },
    },
  ];

  return (
    <>
      <Typography.Title level={5}>{t("SCANNER_HISTORY_ACTION")}</Typography.Title>
      <Space style={{ marginBottom: 12 }}>
        <label htmlFor="scanner-history-count">{t("SCANNER_HISTORY_COUNT")}</label>
        <Select
          id="scanner-history-count"
          value={count}
          options={[5, 10, 25, 50].map((value) => ({ value, label: value }))}
          onChange={(value) => {
            setScans(null);
            setLoadError(false);
            setCount(value);
          }}
        />
      </Space>
      {loadError ? (
        <Alert type="error" showIcon message={t("SCANNER_HISTORY_ERROR")} />
      ) : (
        <Table
          size="small"
          loading={scans === null}
          columns={columns}
          dataSource={scans || []}
          pagination={false}
          scroll={{ x: "max-content" }}
          locale={{ emptyText: t("SCANNER_HISTORY_EMPTY") }}
        />
      )}
    </>
  );
}

export default function ScannerStatus({ t }) {
  const { i18n } = useTranslation("global");
  const { locations } = useLocations();
  const { stations } = useStations();
  const [devices, setDevices] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [latestReleaseVersion, setLatestReleaseVersion] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archiveError, setArchiveError] = useState(false);
  const [updatingKey, setUpdatingKey] = useState(null);
  const [detailsKey, setDetailsKey] = useState(null);
  const releaseColor = (version) => {
    if (!version || !latestReleaseVersion) return undefined;
    return version === latestReleaseVersion ? "green" : "orange";
  };

  const setArchived = async (device, archived) => {
    setUpdatingKey(device.key);
    setArchiveError(false);
    try {
      await updateDoc(doc(firestore, "scanner_status", device.key), {
        archived_at: archived ? serverTimestamp() : deleteField(),
      });
    } catch (_error) {
      setArchiveError(true);
    } finally {
      setUpdatingKey(null);
    }
  };

  useEffect(() => {
    return onSnapshot(
      collection(firestore, "scanner_status"),
      (snapshot) => {
        setDevices(
          snapshot.docs.map((entry) => ({ ...entry.data(), key: entry.id })),
        );
        setLoadError(false);
        setNow(Date.now());
      },
      () => setLoadError(true),
    );
  }, []);

  useEffect(() => {
    let active = true;
    fetch(APPROVED_RELEASE_URL, { cache: "no-cache" })
      .then((response) => {
        if (!response.ok) throw new Error("Could not load approved release");
        return response.json();
      })
      .then((release) => {
        const version = release?.version;
        if (active && typeof version === "string" && /^[0-9A-Za-z.+-]{1,64}$/.test(version)) {
          setLatestReleaseVersion(version);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  const formatDate = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
        dateStyle: "medium",
        timeStyle: "medium",
        timeZone: "America/Guatemala",
      }),
    [i18n.resolvedLanguage, i18n.language],
  );

  const rows = (devices || [])
    .map((device) => {
      const location = locations.find(({ id }) => id === device.location_id);
      const station = stations.find(
        ({ id, station_type }) =>
          String(id || "").toLowerCase() ===
            String(device.station_id || "").toLowerCase() ||
          String(station_type || "").toLowerCase() ===
            String(device.station_id || "").toLowerCase(),
      );
      const lastSeen = device.last_seen_at?.toMillis?.();
      const interval =
        Number.isFinite(device.interval_ms) && device.interval_ms > 0
          ? Math.min(device.interval_ms, DEFAULT_INTERVAL_MS)
          : DEFAULT_INTERVAL_MS;
      const age = Number.isFinite(lastSeen) ? Math.max(0, now - lastSeen) : null;
      const recent = age !== null && age < interval * 2;
      const connectionColor =
        age === null
          ? undefined
          : age < interval * 2
            ? "green"
            : age < interval * 30
              ? "brown"
              : "#000000";

      return {
        ...device,
        location: location?.name || device.location_id,
        station: station?.name || device.station_id,
        lastSeen,
        connectionColor,
        status: age === null ? "UNKNOWN" : recent ? "RECENT" : "STALE",
      };
    })
    .sort(
      (a, b) =>
        String(a.location || "").localeCompare(String(b.location || "")) ||
        String(a.station || "").localeCompare(String(b.station || "")) ||
        String(a.device_id || "").localeCompare(String(b.device_id || "")),
    );

  const activeRows = rows.filter((row) => !row.archived_at);
  const archivedRows = rows.filter((row) => Boolean(row.archived_at));
  const visibleRows = showArchived ? archivedRows : activeRows;
  const selectedScanner = rows.find(({ key }) => key === detailsKey);

  const columns = [
    { title: t("SCANNER_STATUS_LOCATION"), dataIndex: "location" },
    { title: t("SCANNER_STATUS_ROOM"), dataIndex: "room_id", render: (room) => room || "—" },
    { title: t("SCANNER_STATUS_STATION"), dataIndex: "station" },
    { title: t("SCANNER_STATUS_DEVICE"), dataIndex: "device_id" },
    {
      title: t("SCANNER_STATUS_CONNECTION"),
      dataIndex: "status",
      render: (status, row) => (
        <Tag color={row.connectionColor}>
          {t(`SCANNER_STATUS_${status}`)}
        </Tag>
      ),
    },
    {
      title: t("SCANNER_STATUS_LAST"),
      dataIndex: "lastSeen",
      render: (lastSeen) =>
        Number.isFinite(lastSeen) ? formatDate.format(lastSeen) : "—",
    },
    {
      title: t("SCANNER_STATUS_ACTION"),
      key: "details",
      render: (_value, row) => (
        <Button type="link" onClick={() => {
          setArchiveError(false);
          setDetailsKey(row.key);
        }}>
          {t("SCANNER_STATUS_DETAILS")}
        </Button>
      ),
    },
  ];

  return (
    <section aria-labelledby="scanner-status-title">
      {selectedScanner && (
        <Modal
          open
          title={t("SCANNER_STATUS_DETAILS_TITLE", { device: selectedScanner.device_id || "-" })}
          onCancel={() => setDetailsKey(null)}
          width={960}
          footer={selectedScanner.archived_at ? (
            <Button
              loading={updatingKey === selectedScanner.key}
              onClick={() => void setArchived(selectedScanner, false)}
            >
              {t("SCANNER_STATUS_RESTORE")}
            </Button>
          ) : (
            <Popconfirm
              title={t("SCANNER_STATUS_CONFIRM_ARCHIVE")}
              okText={t("SCANNER_STATUS_ARCHIVE")}
              cancelText={t("SCANNER_STATUS_CANCEL")}
              onConfirm={() => void setArchived(selectedScanner, true)}
            >
              <Button
                disabled={selectedScanner.status === "RECENT"}
                loading={updatingKey === selectedScanner.key}
              >
                {t("SCANNER_STATUS_ARCHIVE")}
              </Button>
            </Popconfirm>
          )}
        >
          {archiveError && (
            <Alert type="error" showIcon message={t("SCANNER_STATUS_ARCHIVE_ERROR")} />
          )}
          <Descriptions size="small" column={1}>
            <Descriptions.Item label={t("SCANNER_STATUS_VERSION")}>
              <Tag color={releaseColor(selectedScanner.production_version)}>
                {selectedScanner.production_version || "-"}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t("SCANNER_STATUS_IP")}>
              {selectedScanner.ip_address || "-"}
            </Descriptions.Item>
          </Descriptions>
          {selectedScanner.device_id && (
            <ScanHistory
              key={selectedScanner.key}
              deviceId={selectedScanner.device_id}
              formatDate={formatDate}
              t={t}
            />
          )}
        </Modal>
      )}
      <Typography.Paragraph type="secondary">
        {t("SCANNER_STATUS_HELP")}
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">
        {t("SCANNER_STATUS_LATEST_RELEASE")}: {latestReleaseVersion || "—"}
      </Typography.Paragraph>
      {loadError ? (
        <Alert type="error" showIcon message={t("SCANNER_STATUS_ERROR")} />
      ) : (
        <>
          {archiveError && !selectedScanner && (
            <Alert
              type="error"
              showIcon
              message={t("SCANNER_STATUS_ARCHIVE_ERROR")}
              style={{ marginBottom: 12 }}
            />
          )}
          <Space style={{ marginBottom: 12 }}>
            <Button onClick={() => setShowArchived((value) => !value)}>
              {showArchived
                ? t("SCANNER_STATUS_SHOW_ACTIVE", { count: activeRows.length })
                : t("SCANNER_STATUS_SHOW_ARCHIVED", { count: archivedRows.length })}
            </Button>
          </Space>
          <Table
            size="small"
            loading={devices === null}
            columns={columns}
            dataSource={visibleRows}
            pagination={false}
            scroll={{ x: "max-content" }}
            locale={{
              emptyText: t(
                showArchived
                  ? "SCANNER_STATUS_EMPTY_ARCHIVED"
                  : "SCANNER_STATUS_EMPTY",
              ),
            }}
          />
        </>
      )}
    </section>
  );
}
