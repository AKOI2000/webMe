import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { getWebsiteForUser } from "@/lib/websites";
import { getRecentEvents, getRejections } from "@/lib/debug";
import WebsiteHeader from "../WebsiteHeader";
import DebugStream from "./DebugStream";
import styles from "../../websites.module.scss";
import debug from "./debug.module.scss";

export const metadata = { title: "Debug" };

export default function DebugPage({ params }) {
  return (
    <main className={styles.page}>
      <Suspense fallback={<div className={styles.skeletonBlock} aria-busy="true" aria-label="Loading debug view" />}>
        <DebugContent params={params} />
      </Suspense>
    </main>
  );
}

async function DebugContent({ params }) {
  const [{ id }, { user }] = await Promise.all([params, requireSession()]);
  const website = await getWebsiteForUser(user.id, id);
  if (!website) notFound();
  const [events, rejections] = await Promise.all([getRecentEvents(website.id, { debugOnly: true }), getRejections(website.id)]);

  return (
    <>
      <WebsiteHeader website={website} current="debug" />
      <section className={debug.intro} aria-label="Sending debug events">
        <p className={styles.hint}>
          Debug events show here as they arrive and never count in reports, so you can test on a live site. Turn them on with{" "}
          <code className={debug.inline}>data-debug</code> on the script tag, or <code className={debug.inline}>debug: true</code> in{" "}
          <code className={debug.inline}>init()</code>. The browser console then logs each event and the endpoint&apos;s reply.
        </p>
      </section>
      <DebugStream websiteId={website.id} initialEvents={events} initialRejections={rejections} />
    </>
  );
}
