import React, { useState } from "react";
import { Button, Collapse, Space, Typography } from "antd";
import ScannerQrGenerator from "./ScannerQRGenerator";
import { useLocations } from "../hooks/useLocations";
import { useStations } from "../hooks/useStations";

export default function ScannerSettings({ t }) {
  const { locations } = useLocations();
  const { stations } = useStations();
  const [assignment, setAssignment] = useState(null);

  const locationGroups = locations.map((location) => {
    const assignedStations = stations.filter((station) =>
      (location.stations || []).includes(station.id),
    );

    return {
      key: location.id,
      label: location.name || location.id,
      children: assignedStations.length ? (
        <Space wrap>
          {assignedStations.map((station) => {
            const stationId = station.station_type || station.id;
            const selected =
              assignment?.locationId === location.id &&
              assignment.stationId === stationId;
            return (
              <Button
                key={station.id}
                aria-pressed={selected}
                type={selected ? "primary" : "default"}
                onClick={() => setAssignment({ locationId: location.id, stationId })}
              >
                {station.name || stationId}
              </Button>
            );
          })}
        </Space>
      ) : t("ADMIN_NO_ASSIGNED_STATIONS"),
    };
  });

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Typography.Paragraph>{t("ADMIN_SCANNER_GROUPS_HELP")}</Typography.Paragraph>
      <Collapse items={locationGroups} />
      <ScannerQrGenerator
        key={JSON.stringify(assignment)}
        initialAssignment={assignment}
        stations={stations}
        locations={locations}
        t={t}
      />
    </Space>
  );
}
