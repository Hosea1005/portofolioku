-- TKO-04: nomor urut invoice INV/YYYY/MM/000123. Sequence tidak pernah mundur, aman untuk transaksi paralel.
CREATE SEQUENCE IF NOT EXISTS "invoice_seq" START 1;
