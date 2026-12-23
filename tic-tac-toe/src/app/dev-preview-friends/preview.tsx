"use client";

import "./mock";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import FriendsPage from "@/app/friends/page";

export function Preview() {
  const { refresh } = useAuth();
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return <FriendsPage />;
}
