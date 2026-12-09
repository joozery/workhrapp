import type { CurrentEmployee } from "@/lib/current-employee";
import { maskIdCard, todayBangkok } from "@/lib/attendance";
import type { DocSettings } from "@/lib/doc-settings";
import { fillTemplate } from "@/lib/doc-template";
import { baht, bahtText, thaiDate } from "@/lib/format";
import { tenure, tenureText } from "@/lib/tenure";

type Props = { employee: CurrentEmployee; idCard?: string; workedDays: number; since: string; kind: "work" | "salary"; docs: DocSettings; assetRequestId: string };

export function CertificateDocument({ employee: e, idCard, workedDays, since, kind, docs, assetRequestId }: Props) {
  const today = todayBangkok();
  const t = tenure(e.startDate, today);
  const income = e.salary + e.positionAllowance;
  const { company, signer } = docs;
  const text = docs.certificate[kind];
  const assetQuery = `?request=${encodeURIComponent(assetRequestId)}`;
  const paragraphs = fillTemplate(text.body, {
    name: `${e.prefix}${e.firstName} ${e.lastName}`,
    idCard: maskIdCard(idCard),
    company: company.name,
    position: e.position,
    branch: e.branch?.name ?? "",
    startDate: thaiDate(e.startDate),
    tenure: tenureText(t),
    since: thaiDate(since < e.startDate ? e.startDate : since),
    workedDays: String(workedDays),
    salary: baht(e.salary),
    allowanceText: e.positionAllowance > 0 ? ` และค่าตำแหน่งเดือนละ ${baht(e.positionAllowance)} บาท` : "",
    income: baht(income),
    incomeText: bahtText(income),
    today: thaiDate(today),
  });

  return (
    <article className="a4 certificate-document" aria-labelledby="certificate-title">
      <header className="certificate-issuer">
        {docs.logo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/print-asset/logo${assetQuery}`} alt="" className="doc-logo" style={{ display: "block", margin: "0 auto 10px", height: 64, width: "auto", maxWidth: 220, objectFit: "contain" }} />}
        <div className="certificate-company">{company.name}</div>
        <div className="certificate-address">{company.address}</div>
        {(company.taxId || company.phone) && (
          <div className="certificate-address">{[company.taxId && `เลขประจำตัวผู้เสียภาษี ${company.taxId}`, company.phone && `โทร ${company.phone}`].filter(Boolean).join(" · ")}</div>
        )}
      </header>
      <div className="certificate-date">วันที่ {thaiDate(today)}</div>
      <h1 id="certificate-title" className="certificate-title">{text.title}</h1>

      {paragraphs.map((segs, i) => (
        <p key={i}>{segs.map((s, j) => (s.bold ? <b key={j}>{s.text}</b> : s.text))}</p>
      ))}

      <div className="certificate-signature">
        {signer.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/print-asset/signature${assetQuery}`} alt="" className="doc-signature" style={{ display: "block", margin: "0 auto -18px", height: 56, width: "auto", maxWidth: 180, objectFit: "contain" }} />}
        ........................................<br />({signer.name})<br />{signer.title}
      </div>
    </article>
  );
}
