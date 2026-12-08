import { useEffect, useState } from "react";
import { firestore } from "../../../helpers/firebaseConfig";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  updateDoc,
  Timestamp,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

export const useUsersWithPermissions = () => {
  const [users, setUsers] = useState([]);
  const [whatsAppContacts, setWhatsAppContacts] = useState(null);
  const [whatsAppLoadError, setWhatsAppLoadError] = useState(false);
  const [permissionKeys, setPermissionKeys] = useState([]);

  // Live load of users
  useEffect(() => {
    const usersRef = collection(firestore, "users");
    const q = query(usersRef, orderBy("name", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const data = snap.docs.map((d) => ({
          id: d.id,
          name: d.data().name ?? "Unknown",
          email: d.data().email ?? "Unknown",
          permissions:
            d.data().permissions && typeof d.data().permissions === "object"
              ? d.data().permissions
              : {},
        }));
        setUsers(data);
      },
      (err) => console.error("Error fetching users:", err),
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => onSnapshot(
    collection(firestore, "user_whatsapp_subscriptions"),
    (snap) => {
      setWhatsAppContacts(new Map(snap.docs.map((entry) => [entry.id, entry.data()])));
      setWhatsAppLoadError(false);
    },
    () => {
      setWhatsAppContacts(null);
      setWhatsAppLoadError(true);
    },
  ), []);

  async function updateWhatsAppPhone(userId, phoneNumber) {
    const ref = doc(firestore, "user_whatsapp_subscriptions", userId);
    await runTransaction(firestore, async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.data()?.phoneNumber === phoneNumber) return;
      transaction.set(ref, { phoneNumber, daily: false, optedInAt: null });
    });
  }

  async function updateDailyWhatsApp(userId, phoneNumber, daily) {
    const ref = doc(firestore, "user_whatsapp_subscriptions", userId);
    await runTransaction(firestore, async (transaction) => {
      const existing = await transaction.get(ref);
      if (!phoneNumber || existing.data()?.phoneNumber !== phoneNumber) {
        throw new Error("WhatsApp number changed");
      }
      transaction.update(ref, { daily, optedInAt: daily ? serverTimestamp() : null });
    });
  }

  // Build unique permission keys dynamically
  useEffect(() => {
    const all = new Set();
    users.forEach((u) => {
      Object.keys(u.permissions ?? {}).forEach((k) => all.add(k));
    });
    setPermissionKeys(Array.from(all).sort());
  }, [users]);

  // Update a single permission value
  const updatePermission = async (userId, key, value) => {
    try {
      const userRef = doc(firestore, "users", userId);
      const ts = Timestamp.now();

      await updateDoc(userRef, {
        [`permissions.${key}`]: value,
        updated: ts,
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                permissions: { ...u.permissions, [key]: value },
                updated: ts,
              }
            : u,
        ),
      );
    } catch (err) {
      console.error("Error updating permission:", err);
    }
  };

  return {
    users,
    whatsAppContacts,
    whatsAppLoadError,
    updateWhatsAppPhone,
    updateDailyWhatsApp,
    permissionKeys,
    updatePermission,
  };
};
