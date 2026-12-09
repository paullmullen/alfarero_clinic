import React, { useCallback, useMemo, useState } from "react";
import { Alert, Button, Table, Checkbox, Input, Modal, Typography, message } from "antd";

import { formatWhatsAppPhone, isWhatsAppPhone, normalizeWhatsAppPhone } from "../../../utils/whatsappPhone";

const { Title } = Typography;

export default function UserPermissionsTable({
  users,
  permissionKeys,
  onChangePermission,
  whatsAppContacts,
  whatsAppLoadError,
  onSaveWhatsAppPhone,
  onChangeDailyWhatsApp,
  t,
}) {
  const label = useCallback((key, fallback) => {
    if (!t) return fallback ?? key;
    const v = t(key);
    // i18next commonly returns the key itself when missing
    return v && v !== key ? v : (fallback ?? key);
  }, [t]);

  const [editing, setEditing] = useState(null);
  const [draftPhone, setDraftPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [saving, setSaving] = useState(false);

  async function savePhone() {
    const phoneNumber = normalizeWhatsAppPhone(draftPhone);
    if (draftPhone.trim() && !isWhatsAppPhone(phoneNumber)) {
      setPhoneError("WHATSAPP_PHONE_INVALID");
      return;
    }
    setSaving(true);
    try {
      await onSaveWhatsAppPhone(editing.id, phoneNumber);
      setEditing(null);
    } catch {
      setPhoneError("WHATSAPP_PHONE_SAVE_ERROR");
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo(() => {
    return [
      {
        title: label("common.name", "Name"),
        dataIndex: "name",
        key: "name",
        fixed: "left",
        width: 200,
      },
      {
        title: label("common.email", "Email"),
        dataIndex: "email",
        key: "email",
        width: 260,
      },
      {
        title: t("WHATSAPP_PHONE"),
        key: "whatsappPhone",
        width: 200,
        render: (_, user) => {
          const phone = formatWhatsAppPhone(whatsAppContacts?.get(user.id)?.phoneNumber ?? "");
          return (
            <Button type="link" disabled={!whatsAppContacts || saving} onClick={() => {
              setEditing(user);
              setDraftPhone(phone);
              setPhoneError("");
            }}>
              {phone || t("WHATSAPP_PHONE_ADD")}
            </Button>
          );
        },
      },
      {
        title: t("WHATSAPP_RECEIVE_DAILY"),
        key: "receiveDailyWhatsApp",
        width: 145,
        align: "center",
        render: (_, user) => {
          const contact = whatsAppContacts?.get(user.id);
          const phoneNumber = contact?.phoneNumber || "";
          const hasNumber = isWhatsAppPhone(phoneNumber);
          return (
            <span title={t(hasNumber ? "WHATSAPP_CONSENT_HINT" : "WHATSAPP_PHONE_REQUIRED")}>
              <Checkbox
                aria-label={`${t("WHATSAPP_RECEIVE_DAILY")} — ${user.name}`}
                checked={hasNumber && contact.daily === true}
                disabled={!hasNumber || saving}
                onChange={async (event) => {
                  setSaving(true);
                  try {
                    await onChangeDailyWhatsApp(user.id, phoneNumber, event.target.checked);
                  } catch {
                    message.error(t("WHATSAPP_PHONE_SAVE_ERROR"));
                  } finally {
                    setSaving(false);
                  }
                }}
              />
            </span>
          );
        },
      },
      ...permissionKeys.map((permKey) => ({
        title: label(`permissions.${permKey}`, permKey),
        dataIndex: "permissions",
        key: permKey,
        width: 110,
        align: "center",
        render: (_, record) => {
          const value =
            typeof record.permissions === "object" &&
            record.permissions !== null
              ? !!record.permissions[permKey]
              : false;

          return (
            <Checkbox
              aria-label={`${label(`permissions.${permKey}`, permKey)} — ${record.name || record.email || record.id}`}
              checked={value}
              onChange={(event) => onChangePermission(record.id, permKey, event.target.checked)}
            />
          );
        },
      })),
    ];
  }, [permissionKeys, onChangePermission, label, whatsAppContacts, onChangeDailyWhatsApp, saving, t]);

  return (
    <>
      <Title level={3}>
        {label("settings.userPermissions.title", "User Permissions")}
      </Title>

      {whatsAppLoadError && <Alert type="error" showIcon message={t("WHATSAPP_PHONE_LOAD_ERROR")} />}
      <Modal
        open={!!editing}
        title={`${t("WHATSAPP_PHONE")} — ${editing?.name || ""}`}
        okText={t("WHATSAPP_PHONE_SAVE")}
        onOk={savePhone}
        onCancel={() => setEditing(null)}
        confirmLoading={saving}
        cancelButtonProps={{ disabled: saving }}
        closable={!saving}
        maskClosable={!saving}
        keyboard={!saving}
      >
        <Input
          aria-label={t("WHATSAPP_PHONE")}
          type="tel"
          value={draftPhone}
          placeholder={t("WHATSAPP_PHONE_FORMAT")}
          onChange={(event) => {
            setDraftPhone(event.target.value);
            setPhoneError("");
          }}
          disabled={saving}
        />
        <Typography.Text type="secondary">{t("WHATSAPP_PHONE_EDIT_HINT")}</Typography.Text>
        {phoneError && <Alert type="error" showIcon message={t(phoneError)} />}
      </Modal>
      <Table
        size="middle"
        rowKey="id"
        dataSource={users}
        pagination={{ pageSize: 8 }}
        columns={columns}
        scroll={{ x: 800 }}
      />
    </>
  );
}
