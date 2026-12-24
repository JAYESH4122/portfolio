import Image from "next/image";
import { site } from "@/config/site";
import portrait from "../../public/images/portrait-cutout.png";

export function Portrait() {
  return (
    <div className="portrait">
      <div className="portrait-shadow" aria-hidden="true" />
      <Image src={portrait} alt={`${site.name} in a beanie, sunglasses and a dark jacket`} preload sizes="(min-width: 900px) 33vw, 70vw" />
    </div>
  );
}
