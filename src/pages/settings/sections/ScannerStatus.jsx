import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Popconfirm, Space, Table, Tag, Typography } from "antd";
import { collection, deleteField, doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { useTranslation } from "react-i18next";
import { firestore } from "../../../helpers/firebaseConfig";
import { useLocations } from "../hooks/useLocations";
import { useStations } from "../hooks/useStations";

const DEFAULT_INTERVAL_MS = 30 * 1000;
const APPROVED_RELEASE_URL =
  "https://raw.githubusercontent.com/paullmullen/multimedica-scanner/main/release-output/approved-production-release.json";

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
        timeStyle: "short",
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

  const columns = [
    { title: t("SCANNER_STATUS_LOCATION"), dataIndex: "location" },
    { title: t("SCANNER_STATUS_ROOM"), dataIndex: "room_id", render: (room) => room || "—" },
    { title: t("SCANNER_STATUS_STATION"), dataIndex: "station" },
    { title: t("SCANNER_STATUS_DEVICE"), dataIndex: "device_id" },
    {
      title: t("SCANNER_STATUS_VERSION"),
      dataIndex: "production_version",
      render: (version) => <Tag color={releaseColor(version)}>{version || "—"}</Tag>,
    },
    {
      title: t("SCANNER_STATUS_IP"),
      dataIndex: "ip_address",
      render: (ipAddress) => ipAddress || "—",
    },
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
      key: "archiveAction",
      render: (_value, row) =>
        row.archived_at ? (
          <Button
            type="link"
            loading={updatingKey === row.key}
            onClick={() => void setArchived(row, false)}
          >
            {t("SCANNER_STATUS_RESTORE")}
          </Button>
        ) : (
          <Popconfirm
            title={t("SCANNER_STATUS_CONFIRM_ARCHIVE")}
            okText={t("SCANNER_STATUS_ARCHIVE")}
            cancelText={t("SCANNER_STATUS_CANCEL")}
            onConfirm={() => void setArchived(row, true)}
          >
            <Button
              type="link"
              disabled={row.status === "RECENT"}
              loading={updatingKey === row.key}
            >
              {t("SCANNER_STATUS_ARCHIVE")}
            </Button>
          </Popconfirm>
        ),
    },
  ];

  return (
    <section aria-labelledby="scanner-status-title">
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
          {archiveError && (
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
