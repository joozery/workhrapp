"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Card, Dialog, Flex, Grid, Heading, IconButton, Select, Table, Text, TextField } from "@radix-ui/themes";
import { Plus, Trash2 } from "lucide-react";
import { branches, employees, errorDeductions, getBranch, getEmployee, type ErrorDeduction } from "@/lib/mock";
import { branchDaily } from "@/lib/payroll";
import { baht, num, thaiShortDate } from "@/lib/format";

export function CommissionClient({ month }: { month: string }) {
  const [branchId, setBranchId] = useState(branches[0].id);
  const [errors, setErrors] = useState<ErrorDeduction[]>(errorDeductions);
  const [sales, setSales] = useState<Record<string, number>>({});
  const days = useMemo(() => branchDaily(branchId, month, { errors, sales }), [branchId, month, errors, sales]);

  const [form, setForm] = useState({ date: `${month}-01`, amount: "", reason: "", target: `branch:${branchId}` });
  const [salesForm, setSalesForm] = useState({ date: `${month}-01`, amount: "" });

  const addError = () => {
    const [type, id] = form.target.split(":");
    setErrors((x) => [
      ...x,
      {
        id: crypto.randomUUID(),
        date: form.date,
        amount: Number(form.amount),
        reason: form.reason,
        target: type === "branch" ? { type: "branch", branchId: id } : { type: "employee", employeeId: id },
      },
    ]);
    setForm({ ...form, amount: "", reason: "" });
  };

  const monthErrors = errors.filter((x) => x.date.startsWith(month));

  return (
    <>
      <Flex gap="2" mb="3" wrap="wrap" align="center">
        <Select.Root value={branchId} onValueChange={setBranchId}>
          <Select.Trigger />
          <Select.Content>{branches.map((b) => <Select.Item key={b.id} value={b.id}>{b.name}</Select.Item>)}</Select.Content>
        </Select.Root>

        <Dialog.Root>
          <Dialog.Trigger><Button variant="soft"><Plus size={16} /> บันทึกยอดขาย</Button></Dialog.Trigger>
          <Dialog.Content maxWidth="400px">
            <Dialog.Title>บันทึกยอดขาย {getBranch(branchId).name}</Dialog.Title>
            <Flex direction="column" gap="3">
              <TextField.Root type="date" value={salesForm.date} onChange={(e) => setSalesForm({ ...salesForm, date: e.target.value })} />
              <TextField.Root type="number" placeholder="ยอดขาย (บาท)" value={salesForm.amount} onChange={(e) => setSalesForm({ ...salesForm, amount: e.target.value })} />
              <Dialog.Close>
                <Button disabled={!Number(salesForm.amount)} onClick={() => setSales((s) => ({ ...s, [`${branchId}|${salesForm.date}`]: Number(salesForm.amount) }))}>บันทึก</Button>
              </Dialog.Close>
            </Flex>
          </Dialog.Content>
        </Dialog.Root>

        <Dialog.Root>
          <Dialog.Trigger><Button color="red" variant="soft"><Plus size={16} /> หักค่าความผิดพลาด</Button></Dialog.Trigger>
          <Dialog.Content maxWidth="420px">
            <Dialog.Title>หักค่าความผิดพลาด</Dialog.Title>
            <Flex direction="column" gap="3">
              <Select.Root value={form.target} onValueChange={(target) => setForm({ ...form, target })}>
                <Select.Trigger />
                <Select.Content>
                  <Select.Group>
                    <Select.Label>ทั้งสาขา (หักจากกองค่าคอมวันนั้น)</Select.Label>
                    {branches.map((b) => <Select.Item key={b.id} value={`branch:${b.id}`}>{b.name}</Select.Item>)}
                  </Select.Group>
                  <Select.Separator />
                  <Select.Group>
                    <Select.Label>รายบุคคล (หักจากค่าคอมของคนนั้น)</Select.Label>
                    {employees.map((e) => <Select.Item key={e.id} value={`employee:${e.id}`}>{e.firstName} ({e.nickname})</Select.Item>)}
                  </Select.Group>
                </Select.Content>
              </Select.Root>
              <TextField.Root type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <TextField.Root type="number" placeholder="จำนวนเงิน (บาท)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <TextField.Root placeholder="สาเหตุ เช่น ทอนเงินผิด" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
              <Dialog.Close><Button color="red" disabled={!Number(form.amount) || !form.reason} onClick={addError}>บันทึกการหัก</Button></Dialog.Close>
            </Flex>
          </Dialog.Content>
        </Dialog.Root>
      </Flex>

      <Grid columns={{ initial: "1", lg: "3" }} gap="4">
        <Card style={{ gridColumn: "span 2", overflowX: "auto" }}>
          <Table.Root size="1">
            <Table.Header>
              <Table.Row>
                {["วันที่", "ยอดขาย", "ค่าคอม", "หักผิดพลาด", "สุทธิ", "คนเข้างาน", "ต่อคน"].map((h, i) => (
                  <Table.ColumnHeaderCell key={h} justify={i ? "end" : "start"}>{h}</Table.ColumnHeaderCell>
                ))}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {days.map((d) => (
                <Table.Row key={d.date}>
                  <Table.Cell>{thaiShortDate(d.date)}</Table.Cell>
                  <Table.Cell justify="end">{num(d.sales)}</Table.Cell>
                  <Table.Cell justify="end">{baht(d.grossPool)}</Table.Cell>
                  <Table.Cell justify="end">{d.branchErrors ? <Text color="red">−{baht(d.branchErrors)}</Text> : "–"}</Table.Cell>
                  <Table.Cell justify="end">{baht(d.netPool)}</Table.Cell>
                  <Table.Cell justify="end">
                    {d.staff.length ? d.staff.map((id) => getEmployee(id).nickname).join(", ") : <Badge color="red">ไม่มีคนเข้างาน</Badge>}
                  </Table.Cell>
                  <Table.Cell justify="end"><b>{baht(d.perHead)}</b></Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Card>

        <Card>
          <Heading size="3" mb="2">รายการหักค่าความผิดพลาด</Heading>
          <Flex direction="column" gap="2">
            {monthErrors.map((x) => (
              <Flex key={x.id} justify="between" align="center" gap="2">
                <div>
                  <Text as="p" size="2" weight="medium">{x.reason}</Text>
                  <Text as="p" size="1" color="gray">
                    {thaiShortDate(x.date)} · {x.target.type === "branch" ? getBranch(x.target.branchId).name : getEmployee(x.target.employeeId).firstName}
                  </Text>
                </div>
                <Flex align="center" gap="2">
                  <Text size="2" color="red">−{baht(x.amount)}</Text>
                  <IconButton size="1" variant="ghost" color="gray" onClick={() => setErrors((e) => e.filter((y) => y.id !== x.id))}>
                    <Trash2 size={14} />
                  </IconButton>
                </Flex>
              </Flex>
            ))}
          </Flex>
        </Card>
      </Grid>
    </>
  );
}
