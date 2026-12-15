import Head from "next/head";
import { config } from "../config";

type SEOProps = {
  title: string;
  description: string;
  type?: "website" | "article";
} & ({ path: string; noIndex?: false } | { path?: never; noIndex: true });

const SEO = ({
  title,
  description,
  path,
  type = "website",
  noIndex,
}: SEOProps) => {
  const { title: siteTitle, siteUrl, social } = config.metadata;
  const pageTitle = `${title} | ${siteTitle}`;
  const image = siteUrl + social.image;

  return (
    <Head>
      <title>{pageTitle}</title>
      <meta name="description" content={description} />
      <meta name="author" content={siteTitle} />
      <link rel="icon" type="image/png" href="/images/favicon.png" />
      {noIndex && <meta name="robots" content="noindex" />}
      {path && <link rel="canonical" href={siteUrl + path} />}
      {path && <meta property="og:url" content={siteUrl + path} />}
      <meta property="og:type" content={type} />
      <meta property="og:locale" content="en_NZ" />
      <meta property="og:site_name" content={siteTitle} />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:image:type" content="image/jpeg" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={social.imageAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:creator" content={social.twitter} />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      <meta name="twitter:image:alt" content={social.imageAlt} />
    </Head>
  );
};

export default SEO;
