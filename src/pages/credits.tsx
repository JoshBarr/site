import { Fragment } from "react";
import Layout from "../components/layout";
import SEO from "../components/seo";
import { credits } from "../components/scene/credits";
import styles from "./credits.module.css";

export default function Credits() {
  return (
    <Layout>
      <SEO
        title="Credits"
        path="/credits"
        description="The maps, surveys and live data behind Josh Barr’s 3D Wellington, from the shape of each roof to the waves off Baring Head."
      />
      <main className="container generic-page theme-text">
        <h1 className="page-title section-top">
          A living city, powered by open data.
        </h1>
        <p className="lead">
          A huge thanks to the organisations that make their data available for
          the community to build awesome things with.
        </p>
        {credits.map(({ title, entries }) => (
          <section key={title} className="section-small">
            <h2 className="tiny-caps">{title}</h2>
            <dl>
              {entries.map(({ what, who, licence }) => (
                <div className={styles.row} key={what}>
                  <dt className="theme-body-text">{what}</dt>
                  <dd>
                    {who.map(({ name, href }, index) => (
                      <Fragment key={href}>
                        {index > 0 && " and "}
                        <a href={href} className="theme-link">
                          {name}
                        </a>
                      </Fragment>
                    ))}
                  </dd>
                  {licence && (
                    <dd className={styles.licence}>
                      <a className="theme-link" href={licence.href}>
                        {licence.name}
                      </a>
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          </section>
        ))}
      </main>
    </Layout>
  );
}

export const getStaticProps = () => ({ props: { isDark: true } });
