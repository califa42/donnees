-- A deposit can have reference data without accounting JSON (PDF-only models, deposits
-- before 2022-04-04). It still needs to be normalized into nbb.deposit, so the raw row
-- only has to carry some source data, whatever its status.
alter table nbb.deposit_raw drop constraint deposit_raw_check;
alter table nbb.deposit_raw add constraint deposit_raw_has_source_check
  check (reference_json is not null or accounting_json is not null or storage_path is not null);
