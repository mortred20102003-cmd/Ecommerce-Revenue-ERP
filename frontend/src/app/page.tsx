"use client";

import React, { useEffect, useState } from "react";
import { UserSession } from "@/types/erp";
import { SESSION_KEY } from "@/lib/formatters";
import AuthScreen from "@/components/auth/AuthScreen";
import CustomerPortal from "@/components/customer/CustomerPortal";
import BackofficeERPPortal from "@/components/backoffice/BackofficeERPPortal";

export default function PCForgeRootApp() {
  const [user, setUser] = useState<UserSession | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  };

  if (!user) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return user.Role === "Customer" ? (
    <CustomerPortal user={user} onLogout={handleLogout} />
  ) : (
    <BackofficeERPPortal user={user} onLogout={handleLogout} />
  );
}