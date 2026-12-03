import type { LucideIcon } from "lucide-react";

type ProfileDetailsProps = {
  id: string;
  title: string;
  icon: LucideIcon;
  rows: ReadonlyArray<{ label: string; value: string }>;
};

export function ProfileDetails({ id, title, icon: Icon, rows }: ProfileDetailsProps) {
  return (
    <section className="profile-card" aria-labelledby={id}>
      <h2 id={id} className="profile-card-title">
        <span className="profile-section-icon"><Icon size={18} aria-hidden="true" /></span>
        {title}
      </h2>
      <dl className="profile-details">
        {rows.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
