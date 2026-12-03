import Link from "next/link";
import { Badge, Button, Card, Flex, Heading, Text } from "@radix-ui/themes";
import { ArrowRight, Wallet } from "lucide-react";
import { baht, thaiMonth } from "@/lib/format";
import type { Payslip } from "@/lib/payroll";

type PayrollSummaryCardProps = {
  month: string;
  slip: Pick<Payslip, "net" | "commission" | "errorTotal" | "advanceTotal" | "sso">;
};

export function PayrollSummaryCard({ month, slip }: PayrollSummaryCardProps) {
  return (
    <Card size="3" className="employee-card">
      <Flex justify="between" align="start" gap="2" mb="2">
        <div>
          <Heading as="h2" size="3">สรุปเงินเดือน</Heading>
          <Text as="p" size="2" color="gray">{thaiMonth(month)}</Text>
        </div>
        <Badge variant="soft" size="2"><Wallet size={17} /></Badge>
      </Flex>
      <Text as="p" size="6" weight="bold">{baht(slip.net)} <Text size="2" color="gray">บาทสุทธิ</Text></Text>
      <Text as="p" size="2" color="gray" mb="3">
        ค่าคอม {baht(slip.commission)} บาท
        {slip.errorTotal > 0 && ` · หักความผิดพลาด ${baht(slip.errorTotal)} บาท`} · หักเบิก {baht(slip.advanceTotal)} บาท · ประกันสังคม {baht(slip.sso)} บาท
      </Text>
      <Flex gap="2" wrap="wrap">
        <Button variant="soft" asChild><Link href="/documents">ดูเอกสาร <ArrowRight size={15} /></Link></Button>
        <Button variant="ghost" mx="1" asChild><Link href="/requests">ขอเบิกล่วงหน้า</Link></Button>
      </Flex>
    </Card>
  );
}
