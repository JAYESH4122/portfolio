/**
 * While About and Work are held in view, their own position is no longer where a
 * link should jump to. Their ids move to markers beside them that stay put.
 */
export function moveAnchors(hold: HTMLElement, places: { about: number; work: number }) {
  const markers = (["about", "expertise", "work"] as const).map((id) => {
    const section = document.getElementById(id)!;
    const marker = document.createElement("div");
    marker.className = "anchor";
    marker.style.top = `${Math.round(places[id === "work" ? "work" : "about"])}px`;
    section.removeAttribute("id");
    marker.id = id;
    hold.append(marker);
    return { id, section, marker };
  });
  return () =>
    markers.forEach(({ id, section, marker }) => {
      marker.remove();
      section.id = id;
    });
}
