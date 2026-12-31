import { site } from "@/config/site";

/** My name with its full stop, and nothing to click: the story ends here. */
export function Footer() {
  return (
    <footer className="footer">
      <p className="footer-name">{site.name}</p>
      <p className="footer-note">© 2026</p>
    </footer>
  );
}
