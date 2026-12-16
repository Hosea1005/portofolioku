import { portfolioContentSchema, type PortfolioContent } from "@/lib/portfolio/schema";

/**
 * Isi contoh untuk pratinjau di landing dan toko. Orang fiktif, jelas ditandai sebagai contoh
 * di antarmuka. Tidak dipakai sebagai testimoni atau bukti.
 */
export const SAMPLE_UIUX: PortfolioContent = portfolioContentSchema.parse({
  schema_version: 1,
  profile: {
    name: "Nadia Putri",
    headline: "UI/UX designer",
    city: "Bandung",
    bio: "Merancang aplikasi yang bisa dipakai ibu saya tanpa bertanya. Lulusan DKV, suka riset lapangan.",
  },
  about: {
    body: "Saya mulai dari desain grafis, lalu pindah ke UI/UX setelah magang di startup logistik. Sekarang fokus di riset pengguna dan sistem desain kecil untuk tim yang baru tumbuh.",
  },
  projects: [
    {
      id: "p1",
      title: "Aplikasi antre puskesmas",
      role: "UX researcher, UI designer",
      year: "2024",
      summary: "Mengubah antre fisik 2 jam jadi notifikasi giliran. Diuji dengan 12 pasien lansia.",
      case_study: {
        problem: "Pasien datang jam 6 pagi untuk nomor antre, lalu menunggu tanpa kepastian.",
        process: "Observasi 3 hari di puskesmas, wawancara 12 pasien, 4 putaran prototipe kertas lalu Figma.",
        result: "Prototipe akhir bisa diselesaikan 11 dari 12 peserta tanpa bantuan.",
      },
    },
    { id: "p2", title: "Redesain dasbor kurir", role: "UI designer", year: "2024", summary: "Mengurangi 5 layar jadi 2 untuk alur serah terima paket." },
    { id: "p3", title: "Sistem desain Kopi Senja", role: "Design system", year: "2023", summary: "34 komponen Figma untuk aplikasi pemesanan kedai kopi lokal." },
  ],
  experience: [
    { id: "e1", company: "Startup logistik", role: "UI/UX intern", start: "2024-02", end: "2024-07", description: "Riset kurir lapangan dan redesain aplikasi kurir." },
  ],
  education: [{ id: "d1", school: "Institut Teknologi Bandung", degree: "S1", field: "Desain Komunikasi Visual", start: "2020", end: "2024" }],
  skills: ["Figma", "Riset pengguna", "Prototyping", "Usability testing", "Design system"],
  certificates: [{ id: "c1", name: "Google UX Design", issuer: "Coursera", year: "2023" }],
  contact: { email: "nadia@contoh.id", whatsapp: "", linkedin: "https://www.linkedin.com/in/contoh", behance: "", github: "" },
});

export const SAMPLE_GRAPHIC: PortfolioContent = portfolioContentSchema.parse({
  schema_version: 1,
  profile: {
    name: "Raka Pratama",
    headline: "Desainer grafis dan ilustrator",
    city: "Yogyakarta",
    bio: "Identitas visual untuk usaha kecil yang ingin terlihat serius tanpa kehilangan rasa lokal.",
  },
  about: { body: "Lulusan ISI Yogyakarta. Mengerjakan logo, kemasan, dan ilustrasi editorial sejak semester 4." },
  projects: [
    { id: "g1", title: "Identitas Warung Mbok Darmi", role: "Logo dan kemasan", year: "2024", summary: "Logo, stiker, dan kemasan untuk warung gudeg yang mulai jualan daring." },
    { id: "g2", title: "Poster Festival Kampung", role: "Ilustrasi", year: "2024", summary: "Seri 6 poster untuk festival budaya tingkat kelurahan." },
    { id: "g3", title: "Sampul buku puisi", role: "Ilustrasi sampul", year: "2023", summary: "Sampul dan 8 ilustrasi isi untuk penerbit indie." },
    { id: "g4", title: "Kemasan kopi Gunung Kidul", role: "Kemasan", year: "2023", summary: "Tiga varian kemasan dengan satu sistem warna." },
  ],
  skills: ["Illustrator", "Procreate", "Branding", "Kemasan", "Tipografi"],
  contact: { email: "raka@contoh.id", whatsapp: "", linkedin: "", behance: "https://www.behance.net/contoh", github: "" },
});

/** Kunci isi contoh di URL /contoh/[template]/[isi]. */
export const SAMPLES = { uiux: SAMPLE_UIUX, grafis: SAMPLE_GRAPHIC } as const;
export type SampleKey = keyof typeof SAMPLES;

export function isSampleKey(value: string): value is SampleKey {
  return Object.hasOwn(SAMPLES, value);
}

/** Isi contoh yang paling cocok untuk template, dipakai kartu toko. */
export const SAMPLE_FOR_TEMPLATE: Record<string, SampleKey> = { garis: "uiux", arsip: "grafis" };
