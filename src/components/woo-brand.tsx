import Image from "next/image";
import { BriefcaseBusiness } from "lucide-react";

type WooBrandProps = {
  inverse?: boolean;
  logoSrc?: string;
};

export function WooBrand({ inverse = false, logoSrc }: WooBrandProps) {
  return (
    <div className={inverse ? "woo-brand woo-brand--inverse" : "woo-brand"}>
      {logoSrc ? (
        <Image src={logoSrc} alt="" width={38} height={38} className="shrink-0" unoptimized />
      ) : (
        <span className="woo-brand-icon"><BriefcaseBusiness size={22} aria-hidden="true" /></span>
      )}
      <span>Work <small>HR</small></span>
    </div>
  );
}
