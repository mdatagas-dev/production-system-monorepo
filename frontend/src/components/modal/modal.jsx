"use client";

import fetchWithAuth from "@/lib/fetchWithAuth";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ModalPin from "./pin";
import Button from "@/components/common/Button";
import AlertError from "@/components/alert/error";
import { Trash2, X } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";

export default function ModalConfirm({ endpoint, urlBack, onDeleted }) {
  const pinRef = useRef(null);
  const router = useRouter();
  const [currentEndpoint, setCurrentEndpoint] = useState(endpoint);
  const [alertError, setAlertError] = useState(null);
  const { t } = useLanguage();

  useEffect(() => {
    setCurrentEndpoint(endpoint);
  }, [endpoint]);

  const handleDelete = async () => {
    setAlertError(null);
    const pinResult = await pinRef.current.openModal();
    if (pinResult !== true) {
      // `pinResult` is `false` on cancel (no toast) or `{ error }` on an
      // invalid/expired/empty PIN (show toast).
      if (pinResult && pinResult.error) {
        setAlertError(pinResult.error);
      }
      return;
    }
    try {
      const result = await fetchWithAuth(currentEndpoint, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (result.error) {
        setAlertError(result.error);
        return;
      }
      if (onDeleted) {
        await onDeleted(currentEndpoint);
      } else {
        router.push(`${urlBack}?alert=data berhasil di hapus`);
      }
    } catch (err) {
      setAlertError("Gagal menghapus data");
    }
  };

  return (
    <>
      <AlertError text={alertError} />
      <dialog id="my_modal_5" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px]">
          <h3 className="font-bold text-lg">{t("common.confirm", "Confirm")}</h3>
          <p className="py-4">{t("common.confirmDeleteMessage", "Apakah kamu yakin akan hapus data ini ?")}</p>
          <div className="modal-action">
            <form method="dialog">
              <div className="flex gap-2">
                <Button
                  type="submit"
                  onClick={handleDelete}
                  variant="danger"
                  icon={Trash2}
                >
                  {t("common.delete", "Delete")}
                </Button>
                <Button type="submit" variant="secondary" icon={X}>
                  {t("common.close", "Close")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </dialog>
      <ModalPin ref={pinRef} />
    </>
  );
}
