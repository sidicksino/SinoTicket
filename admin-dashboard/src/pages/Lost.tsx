import { Link } from "react-router-dom";
import { Page } from "../components/AdminLayout";
import { buttonLook } from "../components/ui/Button";
import { Nothing } from "../components/ui/States";
import { useTitle, useTranslation } from "../i18n";

export default function Lost() {
  const { t } = useTranslation();
  useTitle(t.lost.title);
  return (
    <Page>
      <Nothing title={t.lost.title} text={t.lost.text} className="py-24">
        <Link to="/" className={buttonLook()}>
          {t.lost.home}
        </Link>
      </Nothing>
    </Page>
  );
}
