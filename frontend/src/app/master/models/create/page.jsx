"use client";

import AlertError from "@/components/alert/error";
import FormModel from "@/components/form/formModel";
import fetchWithAuth from "@/lib/fetchWithAuth";
import uploadImage from "@/lib/uploadImage";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useRouter } from "next/navigation";
import { useState } from "react";
import BtnBack from "@/components/btn/btnBack";
import { PageContainer } from "@/components/layout/PageContainer";

export default function CreateModelPage() {
  const router = useRouter();
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());
    // Input file tidak ikut ke JSON: filenya dulu dikirim ke /model/upload,
    // lalu URL hasilnya yang jadi linkimage.
    const image = data.image;
    delete data.image;
    const endPoint = `${apiBaseUrl}/model/post`;

    try {
      if (image instanceof File && image.size > 0) {
        data.linkimage = await uploadImage(image);
      }

      const result = await fetchWithAuth(endPoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (result?.error) {
        setError(result.error);
        return;
      }

      router.push("/master/models?alert=Data berhasil di tambahkan");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <PageContainer title="Tambah Model" actions={<BtnBack url="/master/models" />}>
      {error && <AlertError text={error} />}
      <FormModel onSubmit={handleSubmit} />
    </PageContainer>
  );
}
