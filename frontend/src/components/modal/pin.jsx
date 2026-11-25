"use client";

import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { Check, X } from "lucide-react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";

const ModalPin = forwardRef((props, ref) => {
  const formRef = useRef(null);
  const dialogRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [resolver, setResolver] = useState(null);
  const { t, lang } = useLanguage();

  const openModal = () => {
    if (isOpen) return;
    formRef.current?.reset();
    return new Promise((resolve) => {
      setResolver(() => resolve);
      dialogRef.current?.showModal();
      setIsOpen(true);
    });
  };

  const closeModal = () => {
    dialogRef.current?.close();
    formRef.current?.reset();
    setResolver(null);
    setIsOpen(false);
  };

  // fungsi validasi pin
  const validatePin = async (e) => {
    e.preventDefault();
    const form = new FormData(formRef.current);
    const data = Object.fromEntries(form.entries());
    const endPoint = `${apiBaseUrl}/pin/compare`;

    try {
      const result = await fetchWithAuth(endPoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (result.error) {
        resolver?.({ error: result.error });
        closeModal();
        return false;
      }
      resolver?.(true); // reset setelah selesai
      closeModal();
      return true;
    } catch (error) {
      resolver?.({ error: "Gagal memvalidasi PIN" });
      closeModal();
      return false;
    }
  };

  // expose ke parent
  useImperativeHandle(ref, () => ({
    openModal,
    validatePin,
  }));

  const handleCancel = () => {
    resolver?.(false);
    closeModal();
  };

  return (
    <dialog
      ref={dialogRef}
      id={props.id || "my_modal_6"}
      className="modal modal-bottom sm:modal-middle"
    >
      <div className="modal-box rounded-[28px]">
        <h3 className="font-bold text-lg text-center">{lang === "en" ? "INSERT PIN" : "MASUKKAN PIN"}</h3>
        <div className="modal-action flex flex-col">
          <form
            id="pinForm"
            onSubmit={validatePin}
            ref={formRef}
            method="dialog"
            className="flex flex-col gap-4 w-full"
          >
            <Input
              autoFocus
              name="pin"
              type="password"
              aria-label="PIN"
              placeholder={t("common.insertPin", "Masukkan PIN")}
            />
          </form>
          <div className="modal-action flex justify-between">
            <Button variant="secondary" icon={X} onClick={handleCancel}>
              {t("common.cancel", "Cancel")}
            </Button>
            <Button type="submit" form="pinForm" variant="primary" icon={Check}>
              {t("common.submit", "Submit")}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
});

export default ModalPin;
