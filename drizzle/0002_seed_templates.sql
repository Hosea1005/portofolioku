-- Template gratis bawaan. Kode template ada di src/templates/<slug>.
-- Harga dan status aktif diatur admin di tabel ini; template gratis tidak punya harga (BR-01).
INSERT INTO "templates" ("slug", "name", "professions", "is_free", "is_default_free", "sort_order", "supported_sections", "project_limit")
VALUES
  ('garis', 'Garis', ARRAY['uiux','developer','writer_marketer','other'], true, true, 10,
   ARRAY['profile','about','projects','experience','education','skills','certificates','contact'], 6),
  ('arsip', 'Arsip', ARRAY['graphic','photo_video','other'], true, false, 20,
   ARRAY['profile','projects','about','experience','education','skills','certificates','contact'], 6)
ON CONFLICT ("slug") DO NOTHING;
