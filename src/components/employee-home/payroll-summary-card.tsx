import Link from "next/link";
import { Badge, Button, Card, Flex, Heading, Text } from "@radix-ui/themes";
import { ArrowRight, Wallet } from "lucide-react";
import { baht, thaiMonth } from "@/lib/format";
import type { ClosedSlip } from "@/lib/employee-data";

export function PayrollSummaryCard({ latest }: { latest: ClosedSlip | undefined }) {
  return (
    <Card size="3" className="employee-card">
      <Flex justify="between" align="start" gap="2" mb="2">
        <div>
          <Heading as="h2" size="3">สรุปเงินเดือน</Heading>
          <Text as="p" size="2" color="gray">{latest ? thaiMonth(latest.month) : "ยังไม่มีรอบที่ปิดแล้ว"}</Text>
        </div>
        <Badge variant="soft" size="2"><Wallet size={17} /></Badge>
      </Flex>
      {latest ? (
        <>
          <Text as="p" size="6" weight="bold">{baht(latest.slip.net)} <Text size="2" color="gray">บาทสุทธิ</Text></Text>
          <Text as="p" size="2" color="gray" mb="3">
            รายได้รวม {baht(latest.slip.totalEarnings)} บาท · รายการหัก {baht(latest.slip.totalDeductions)} บาท
          </Text>
        </>
      ) : (
        <Text as="p" size="2" color="gray" mb="3">สลิปเงินเดือนจะแสดงที่นี่เมื่อฝ่ายบุคคลปิดรอบเงินเดือน</Text>
      )}
      <Flex gap="2" wrap="wrap">
        <Button variant="soft" asChild><Link href="/documents">ดูเอกสาร <ArrowRight size={15} /></Link></Button>
        <Button variant="ghost" mx="1" asChild><Link href="/requests">ขอเบิกล่วงหน้า</Link></Button>
      </Flex>
    </Card>
  );
}
