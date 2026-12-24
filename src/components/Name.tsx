import { site } from "@/config/site";

/** "JAYESH.PJ". The dot is an element of its own: it becomes the lamp. */
export function Name() {
  const [first, last] = site.name.split(" ");
  return (
    <span className="name">
      <span className="sr-only">{site.name}</span>
      <span aria-hidden="true">{first}<span className="dot" />{last}</span>
    </span>
  );
}
