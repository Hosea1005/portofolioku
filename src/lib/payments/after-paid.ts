import "server-only";
import { revalidateTag } from "next/cache";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { publicTag } from "@/lib/portfolio/public";
import { formatRupiah } from "@/lib/pricing";
import { getInvoice, type SettleResult } from "./orders";

/** Efek setelah order berubah: bersihkan cache halaman publik, kirim bukti bayar. Dipanggil lewat after(). */
export async function afterSettled(code: string, result: SettleResult) {
  if (!result.changed) return;
  if (result.subdomain) revalidateTag(publicTag(result.subdomain), { expire: 0 });
  if (!result.paid || !result.userId) return;
  const invoice = await getInvoice(result.userId, code);
  if (!invoice?.o.invoiceNumber) return;
  await sendEmail({
    to: invoice.email,
    subject: t("email.receipt.subject", { invoice: invoice.o.invoiceNumber }),
    text: t("email.receipt.body", {
      name: invoice.userName,
      invoice: invoice.o.invoiceNumber,
      template: invoice.name,
      total: formatRupiah(invoice.o.total),
      expires: invoice.licenseExpiresAt ? formatJakartaDate(invoice.licenseExpiresAt) : "-",
      url: `${siteUrl()}/app/transaksi/${code}`,
    }),
  }).catch((error) => console.error("[email bukti bayar]", code, error));
}
