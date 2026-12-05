"use client";

import Image from "next/image";
import { Heading, Text } from "@radix-ui/themes";
import { useEmployeeActivity } from "@/components/employee-attendance/activity-provider";
import { thaiDate } from "@/lib/format";

type EmployeeGreetingProps = {
  date: string;
  firstName: string;
  position: string;
  branchName: string;
};

export function EmployeeGreeting({ date, firstName, position, branchName }: EmployeeGreetingProps) {
  const { activity } = useEmployeeActivity();
  return (
    <section className="employee-hero" aria-labelledby="employee-greeting">
      <div className="employee-hero-photo">
        <Image src="/tyre-space-team.webp" alt="" fill sizes="115px" />
      </div>
      <div className="employee-hero-copy">
        <Text as="p" size="2" color="gray">{thaiDate(activity?.today ?? date)}</Text>
        <Heading id="employee-greeting" as="h1" size="6">สวัสดี คุณ{firstName}</Heading>
        <Text as="p" size="2" color="gray">{position} · {branchName}</Text>
      </div>
    </section>
  );
}
