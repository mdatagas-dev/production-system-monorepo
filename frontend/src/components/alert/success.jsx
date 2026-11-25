"use client";

import Toast from "@/components/alert/toast";

export default function AlertSuccess({ text }) {
  return <Toast type="success" text={text} />;
}
