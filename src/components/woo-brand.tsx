import Image from "next/image";

type WooBrandProps = {
  inverse?: boolean;
};

export function WooBrand({ inverse = false }: WooBrandProps) {
  return (
    <div className={inverse ? "woo-brand woo-brand--inverse" : "woo-brand"}>
      <Image
        src={inverse ? "/thr-logo-inverse.svg" : "/thr-logo.svg"}
        alt="THR"
        width={194}
        height={64}
        className="woo-brand-logo"
        unoptimized
        loading="eager"
      />
    </div>
  );
}
