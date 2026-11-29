-- Scope historic employee approval requests to their owning branch.
-- Requests are linked through their target record, then their payload or requester.
-- Unlinked legacy requests are assigned to the main office once, not exposed in every branch.
UPDATE "office_requests" r
SET "branch_id" = COALESCE(
  (SELECT cr."branch_id" FROM "case_records" cr
    WHERE cr."id" = CASE WHEN r."target_entity_type" = 'case' THEN r."target_entity_id" ELSE r."payload_json"->>'caseId' END
    LIMIT 1),
  (SELECT t."branch_id" FROM "tasks" t
    WHERE t."id" = CASE WHEN r."target_entity_type" = 'task' THEN r."target_entity_id" ELSE COALESCE(r."payload_json"->>'taskId', r."payload_json"->>'parentTaskId') END
    LIMIT 1),
  (SELECT c."branch_id" FROM "clients" c
    WHERE c."id" = CASE WHEN r."target_entity_type" = 'client' THEN r."target_entity_id" ELSE r."payload_json"->>'clientId' END
    LIMIT 1),
  NULLIF(r."payload_json"->>'branchId', ''),
  (SELECT bl."branch_id" FROM "office_branch_lawyers" bl
    WHERE bl."lawyer_id" = CASE WHEN r."target_entity_type" = 'lawyer' THEN r."target_entity_id" ELSE r."requested_by_lawyer_id" END
    LIMIT 1),
  'branch_main'
)
WHERE r."branch_id" IS NULL;
