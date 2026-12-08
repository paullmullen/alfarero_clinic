import React from "react";
import { Alert, Card, Divider, Space, Typography } from "antd";
import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useHideMenu } from "../hooks/useHideMenu";

import StationsMaxWait from "./settings/sections/StationsMaxWait";
import LocationsManager from "./settings/sections/LocationsManager";
import UserPermissionsTable from "./settings/sections/UserPermissionsTable";
import ObserversManager from "./settings/sections/ObserversManager";
import WhatsAppTest from "./settings/sections/WhatsAppTest";
import InviteEmailForm from "./settings/sections/InviteEmailForm";
import KnownPatientsUploader from "./settings/sections/KnownPatientsUploader";
import OrganizationsManager from "./settings/sections/OrganizationsManagter";
import VisitTypesManager from "./settings/sections/VisitTypesManager";
import ScannerSettings from "./settings/sections/ScannerSettings";
import ScannerStatus from "./settings/sections/ScannerStatus";

import { useStations } from "./settings/hooks/useStations";
import { useLocations } from "./settings/hooks/useLocations";
import { useUsersWithPermissions } from "./settings/hooks/useUsersWithPermissions";

const { Title } = Typography;

class AdminPageBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <Alert type="error" showIcon message={this.props.errorMessage} />
    ) : this.props.children;
  }
}

const adminPages = [
  { path: "", label: "ADMIN_HOME" },
  { path: "locations", label: "ADMIN_LOCATIONS", description: "ADMIN_LOCATIONS_HELP" },
  { path: "scanners", label: "ADMIN_SCANNERS", description: "SETTINGS_GROUP_SCANNER_DESCRIPTION" },
  { path: "scanner-status", label: "ADMIN_SCANNER_STATUS", description: "ADMIN_SCANNER_STATUS_DESCRIPTION" },
  { path: "users", label: "SETTINGS_GROUP_USERS", description: "SETTINGS_GROUP_USERS_DESCRIPTION" },
  { path: "data", label: "ADMIN_DATA", description: "SETTINGS_GROUP_DATA_DESCRIPTION" },
];

const pageUrl = (path) => path ? `/settings/${path}` : "/settings";

function AdminHome({ t }) {
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      {adminPages.slice(1).map(({ path, label, description }) => (
        <Card key={path} size="small" title={<NavLink to={pageUrl(path)}>{t(label)}</NavLink>}>
          {t(description)}
        </Card>
      ))}
    </Space>
  );
}

function LocationsAndCare({ t }) {
  const { stations, allStations, updateMaxWait } = useStations();
  const { locations, updateLocation, addLocation } = useLocations();

  return (
    <Space direction="vertical" size={24} style={{ width: "100%" }}>
      <LocationsManager
        locations={locations}
        onUpdate={updateLocation}
        onAddLocation={addLocation}
        autoPrintStations={allStations}
        stations={stations}
        t={t}
      />
      <Divider orientation="left">{t("ADMIN_GENERAL")}</Divider>
      <StationsMaxWait stations={stations} onUpdate={updateMaxWait} />
      <OrganizationsManager t={t} />
      <VisitTypesManager stations={stations} t={t} />
    </Space>
  );
}

function UsersAndAccess({ t }) {
  const { users, permissionKeys, updatePermission, whatsAppContacts,
    whatsAppLoadError, updateWhatsAppPhone, updateDailyWhatsApp } = useUsersWithPermissions();

  return (
    <Space direction="vertical" size={24} style={{ width: "100%" }}>
      <UserPermissionsTable
        users={users}
        permissionKeys={permissionKeys}
        onChangePermission={updatePermission}
        whatsAppContacts={whatsAppContacts}
        whatsAppLoadError={whatsAppLoadError}
        onSaveWhatsAppPhone={updateWhatsAppPhone}
        onChangeDailyWhatsApp={updateDailyWhatsApp}
        t={t}
      />
      <InviteEmailForm t={t} />
      <ObserversManager />
      <WhatsAppTest />
    </Space>
  );
}

const pageComponents = {
  "": AdminHome,
  locations: LocationsAndCare,
  scanners: ScannerSettings,
  "scanner-status": ScannerStatus,
  users: UsersAndAccess,
  data: KnownPatientsUploader,
};

export default function Settings() {
  const [t] = useTranslation("global");
  useHideMenu(false);

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      <Title level={1}>{t("SETTINGS")}</Title>
      <nav aria-label={t("SETTINGS")} style={{ marginBottom: 24 }}>
        <Space wrap size={[12, 12]}>
          {adminPages.map(({ path, label }) => (
            <NavLink
              key={path}
              to={pageUrl(path)}
              end
              style={({ isActive }) => ({
                display: "inline-flex",
                alignItems: "center",
                minHeight: 40,
                padding: "8px 14px",
                border: `1px solid ${isActive ? "#1677ff" : "#d9d9d9"}`,
                borderRadius: 6,
                backgroundColor: isActive ? "#1677ff" : "#ffffff",
                color: isActive ? "#ffffff" : "#334155",
                fontWeight: isActive ? 600 : 500,
                lineHeight: 1.4,
                textDecoration: "none",
                whiteSpace: "nowrap",
              })}
            >
              {t(label)}
            </NavLink>
          ))}
        </Space>
      </nav>
      <Routes>
        {adminPages.map(({ path, label }) => {
          const Page = pageComponents[path];
          return (
            <Route key={path} index={!path} path={path || undefined} element={
              <Card>
                <Title level={2}>{t(label)}</Title>
                <AdminPageBoundary key={path} errorMessage={t("ADMIN_LOAD_ERROR")}>
                  <Page t={t} />
                </AdminPageBoundary>
              </Card>
            } />
          );
        })}
        <Route path="*" element={<Navigate to="/settings" replace />} />
      </Routes>
    </div>
  );
}
