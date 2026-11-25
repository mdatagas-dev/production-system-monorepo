"use client";

import Toast from "@/components/alert/toast";

export default function AlertError({ text }) {
  return <Toast type="error" text={text} />;
}
