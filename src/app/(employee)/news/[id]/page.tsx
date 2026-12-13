import { Box, Card, Text } from "@radix-ui/themes";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { requireEmployee } from "@/lib/current-employee";
import { thaiShortDate, thaiWorkDate, thaiWorkTime } from "@/lib/format";
import { collections, isDuplicateKey } from "@/lib/mongodb";

export const metadata = { title: "ข่าวสาร | THR" };

// Per-employee: marks the notice as read, so it must run per request.
export const instant = false;

export default async function NewsPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireEmployee();
  const { id } = await params;
  const { announcements, readNotices } = await collections();
  const news = await announcements.findOne({ _id: id });
  if (!news) notFound();
  // Opening the news counts as reading its notice in the bell.
  await readNotices.updateOne({ employee: me._id, id: `an-${id}` }, { $setOnInsert: { employee: me._id, id: `an-${id}` } }, { upsert: true }).catch((e) => { if (!isDuplicateKey(e)) throw e; });
  return (
    <main>
      <PageHeader title="ข่าวสาร" subtitle={`${thaiShortDate(thaiWorkDate(new Date(news.createdAt)))} · ${thaiWorkTime(news.createdAt)} น.`} />
      <Box px="4" pb="4">
        <Card>
          <Text as="p" size="4" weight="bold" mb="2">{news.title}</Text>
          <Text as="p" size="3" style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>{news.body}</Text>
        </Card>
      </Box>
    </main>
  );
}
