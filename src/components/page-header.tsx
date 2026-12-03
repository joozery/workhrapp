import { Heading, Text } from "@radix-ui/themes";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="px-4 pb-3 pt-[calc(env(safe-area-inset-top)+16px)]">
      <Heading size="6">{title}</Heading>
      {subtitle && (
        <Text as="p" size="2" color="gray">
          {subtitle}
        </Text>
      )}
    </header>
  );
}
