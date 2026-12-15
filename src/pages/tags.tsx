import React from "react";
import Link from "next/link";
import Layout from "../components/layout";
import SEO from "../components/seo";
import { GetStaticProps } from "next";
import { getAllPostsByTag, PostMetaWithFrontMatter } from "../lib/blog";

interface TagsPageProps {
  postsByTag: {
    name: string;
    slug: string;
    count: number;
    posts: PostMetaWithFrontMatter[];
  }[];
}

const Tags: React.FC<TagsPageProps> = ({ postsByTag }) => (
  <Layout>
    <SEO
      title="Posts by tag"
      description="Browse Josh Barr’s writing on design, software engineering and the web by topic."
      path="/tags"
    />
    <div className="container generic-page ">
      <h1 className="page-title section-top theme-text space--large">
        Posts by tag
      </h1>
      <ul className="list-inline tag-cloud">
        {postsByTag.map((tag) => (
          <li key={tag.name}>
            <Link
              href={`/tags/${tag.slug}`}
              className="shadow pill pill--large theme-link theme-border-link"
            >
              {tag.name}{" "}
              <span className="counter theme-border-link theme-link__brand">
                {tag.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  </Layout>
);

export default Tags;

export const getStaticProps: GetStaticProps<TagsPageProps> = async () => {
  const postsByTag = await getAllPostsByTag();

  return {
    props: {
      postsByTag,
      isDark: true,
    },
  };
};
