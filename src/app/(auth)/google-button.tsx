import { signInWithGoogle } from "./actions";
import { SecondaryButton } from "@/components/form";
import { t } from "@/lib/i18n";

export function GoogleButton({ next }: { next?: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next ?? "/app"} />
      <SecondaryButton>{t("auth.google")}</SecondaryButton>
    </form>
  );
}

export function Divider() {
  return (
    <div className="my-6 flex items-center gap-3 font-mono text-xs text-abu">
      <span className="h-px flex-1 bg-garis" />
      {t("auth.or")}
      <span className="h-px flex-1 bg-garis" />
    </div>
  );
}
