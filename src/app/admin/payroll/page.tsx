import { Box, Heading, Text } from "@radix-ui/themes";
import { PayrollClient } from "./payroll-client";
import { PAYROLL_MONTHS } from "@/lib/mock";

export default function AdminPayrollPage() {
  return (
    <Box>
      <Heading size="6" mb="1">เงินเดือน / สลิป</Heading>
      <Text as="p" color="gray" mb="4">
        สุทธิ = เงินเดือน + ค่าตำแหน่ง + ค่าคอม − ประกันสังคม − เงินเบิก − หักขาดงาน
      </Text>
      <PayrollClient months={PAYROLL_MONTHS} />
    </Box>
  );
}
