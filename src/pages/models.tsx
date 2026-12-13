import dynamic from "next/dynamic";
import Head from "next/head";
import { readdir } from "node:fs/promises";

const ModelBrowser = dynamic(
  () => import("../components/scene/models/ModelBrowser"),
  { ssr: false }
);

// Keep the reference photos out of public/ and production builds.
export async function getStaticProps() {
  if (process.env.NODE_ENV !== "development") return { notFound: true };

  const photos = (await readdir("plans/vehicles").catch(() => []))
    .filter((file) => /\.(jpe?g|webp|png)$/i.test(file))
    .sort();

  return { props: { photos } };
}

export default function Models({ photos }: { photos: string[] }) {
  return (
    <>
      <Head>
        <title>Models · Wellington</title>
      </Head>
      <ModelBrowser photos={photos} />
    </>
  );
}
