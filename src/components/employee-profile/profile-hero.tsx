import { AvatarEditor } from "./avatar-editor";
import { BriefcaseBusiness, MapPin } from "lucide-react";

type ProfileHeroProps = {
  fullName: string;
  nickname: string;
  photoVersion?: string;
  position: string;
  branch: string;
  code: string;
};

export function ProfileHero({ fullName, nickname, photoVersion, position, branch, code }: ProfileHeroProps) {
  return (
    <section className="profile-hero" aria-labelledby="profile-name">
      <div className="profile-identity">
        <AvatarEditor nickname={nickname} photoVersion={photoVersion} />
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
