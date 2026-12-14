import { useEffect } from "react";
import { SITE_URL } from "../../utils/seoConfig";
import {
  LOGO_URL,
  SITE_NAME,
} from "../../utils/entitySchema";

const DEFAULT_IMAGE = LOGO_URL;

const setMetaByName = (name, content) => {
  if (!content) return;
  let tag = document.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", name);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
};

const setMetaByProperty = (property, content) => {
  if (!content) return;
  let tag = document.querySelector(`meta[property="${property}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("property", property);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
};

const setCanonical = (href) => {
  let tag = document.querySelector('link[rel="canonical"]');
  if (!tag) {
    tag = document.createElement("link");
    tag.setAttribute("rel", "canonical");
    document.head.appendChild(tag);
  }
  tag.setAttribute("href", href);
};

const setJsonLd = (id, data) => {
  let script = document.getElementById(id);
  if (!data) {
    if (script) script.remove();
    return;
  }
  if (!script) {
    script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
};

const buildBreadcrumbSchema = (path, title) => {
  const crumbs = [{ "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` }];
  if (path !== "/") {
    crumbs.push({
      "@type": "ListItem",
      position: 2,
      name: title,
      item: `${SITE_URL}${path}`,
    });
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs,
  };
};

const PageSEO = ({ title, description, path = "/", canonicalPath, image, noIndex = false, type = "website", datePublished, keywords, faqs, featureList }) => {
  useEffect(() => {
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
    const url = `${SITE_URL}${canonicalPath || path}`;
    const ogImage = image || DEFAULT_IMAGE;

    document.title = fullTitle;

    setMetaByName("title", fullTitle);
    setMetaByName("description", description);
    setMetaByName("keywords", keywords || "");

    const robotsValue = typeof noIndex === "string"
      ? noIndex
      : (noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1");
    setMetaByName("robots", robotsValue);

    setCanonical(url);

    setMetaByProperty("og:type", type === "article" ? "article" : "website");
    setMetaByProperty("og:title", fullTitle);
    setMetaByProperty("og:description", description);
    setMetaByProperty("og:url", url);
    setMetaByProperty("og:site_name", SITE_NAME);
    setMetaByProperty("og:image", ogImage);

    setMetaByName("twitter:card", "summary_large_image");
    setMetaByName("twitter:title", fullTitle);
    setMetaByName("twitter:description", description);
    setMetaByName("twitter:image", ogImage);

    // 1. Breadcrumb Schema
    setJsonLd("page-breadcrumb-schema", buildBreadcrumbSchema(path, title));

    // 2. Article / WebApp Schema (index.html @graph already provides WebSite, Organization, Person)
    let mainSchema = null;
    if (type === "article") {
      mainSchema = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: title,
        image: ogImage,
        datePublished: datePublished || new Date().toISOString(),
        author: { "@id": `${SITE_URL}/#person` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        description: description
      };
    } else if (type === "webapp") {
      mainSchema = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: title,
        url: url,
        description: description,
        applicationCategory: "ProductivityApplication",
        operatingSystem: "All",
        ...(Array.isArray(featureList) && featureList.length > 0 ? { featureList } : {}),
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
      };
    }
    setJsonLd("page-main-schema", mainSchema);

    // Avoid duplicate WebApplication nodes when page-level WebApplication is active
    if (mainSchema?.["@type"] === "WebApplication") {
      document.querySelectorAll('script[type="application/ld+json"]:not([id])').forEach((s) => {
        try {
          const parsed = JSON.parse(s.textContent);
          if (Array.isArray(parsed["@graph"]) && parsed["@graph"].some((n) => n["@id"] === `${SITE_URL}/#application`)) {
            parsed["@graph"] = parsed["@graph"].filter((n) => n["@id"] !== `${SITE_URL}/#application`);
            s.textContent = JSON.stringify(parsed);
          }
        } catch (_) {}
      });
    }

    // 3. FAQ Schema
    if (faqs && faqs.length > 0) {
      setJsonLd("page-faq-schema", {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map(f => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a }
        }))
      });
    }

    return () => {
      setJsonLd("page-breadcrumb-schema", null);
      setJsonLd("page-main-schema", null);
      setJsonLd("page-faq-schema", null);
    };
  }, [title, description, path, canonicalPath, image, noIndex, type, datePublished, keywords, faqs, featureList]);

  return null;
};

export default PageSEO;
