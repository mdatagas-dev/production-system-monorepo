import BtnSave from "@/components/btn/btnSave";

// Card around form fields with the submit button right-aligned below it.
// Page title and the back button belong to PageContainer (title/actions).
export default function FormCard({
  children,
  saveLabel,
  saveDisabled = false,
  ...props
}) {
  return (
    <form className="flex w-full flex-col gap-4" {...props}>
      <div className="rounded-[28px] bg-surface-container-low p-6">
        {children}
      </div>
      <div className="flex justify-end">
        <BtnSave disabled={saveDisabled}>{saveLabel}</BtnSave>
      </div>
    </form>
  );
}
