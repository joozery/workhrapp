import { Box, Heading, Text } from "@radix-ui/themes";
import { advances, docRequests } from "@/lib/mock";
import { RequestsAdminClient } from "./requests-admin-client";

export default function AdminRequestsPage() {
  return (
    <Box>
      <Heading size="6" mb="1">คำขอจากพนักงาน</Heading>
      <Text as="p" color="gray" mb="4">อนุมัติหนังสือรับรอง สลิปย้อนหลัง และการเบิกเงินล่วงหน้า</Text>
      <RequestsAdminClient initialDocs={docRequests} initialAdvances={advances} />
    </Box>
  );
}
