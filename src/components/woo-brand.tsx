import Image from "next/image";

type WooBrandProps = {
  inverse?: boolean;
};

export function WooBrand({ inverse = false }: WooBrandProps) {
  return (
    <div className={inverse ? "woo-brand woo-brand--inverse" : "woo-brand"}>
      <Image
        src={inverse ? "/tyre-space-logo-inverse.svg" : "/tyre-space-logo.svg"}
        alt="Tyre Space"
        width={128}
        height={36}
        className="woo-brand-logo"
        unoptimized
        loading="eager"
      />
      <small>HR</small>
    </div>
  );
}
