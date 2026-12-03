import { Box, Heading, Text } from "@radix-ui/themes";
import { CommissionClient } from "./commission-client";
import { thaiMonth } from "@/lib/format";

export default function AdminCommissionPage() {
  return (
    <Box>
      <Heading size="6" mb="1">ค่าคอมรายวัน / หักค่าความผิดพลาด</Heading>
      <Text as="p" color="gray" mb="4">
        ค่าคอมสาขาต่อวัน = ยอดขาย × อัตรา − หักผิดพลาดระดับสาขา แล้วแบ่งเท่ากันให้พนักงานที่เข้างานวันนั้น ·
        หักผิดพลาดรายบุคคลจะหักจากค่าคอมรวมของคนนั้น · งวด {thaiMonth("2026-11")}
      </Text>
      <CommissionClient month="2026-11" />
    </Box>
  );
}
