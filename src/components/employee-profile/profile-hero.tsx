import Image from "next/image";
import { BriefcaseBusiness, MapPin } from "lucide-react";

type ProfileHeroProps = {
  fullName: string;
  nickname: string;
  avatarSrc?: string;
  position: string;
  branch: string;
  code: string;
};

export function ProfileHero({ fullName, nickname, avatarSrc, position, branch, code }: ProfileHeroProps) {
  return (
    <section className="profile-hero" aria-labelledby="profile-name">
      <div className="profile-identity">
        <span className="profile-avatar" aria-hidden="true">
          {avatarSrc ? <Image src={avatarSrc} alt="" width={56} height={56} unoptimized /> : nickname}
        </span>
        <div>
          <h2 id="profile-name">{fullName}</h2>
          <p>{position}</p>
        </div>
      </div>
      <div className="profile-identity-meta">
        <span><BriefcaseBusiness size={15} aria-hidden="true" /> {code}</span>
        <span><MapPin size={15} aria-hidden="true" /> {branch}</span>
      </div>
    </section>
  );
}
