package com.knowledgeforge.knowledgeforge;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** robots.txt and sitemap.xml for the public landing page; everything else needs a login and stays out of search. */
@RestController
public class SeoController {

    private final String base;

    public SeoController(@Value("${kf.public-url}") String publicUrl) {
        this.base = publicUrl.strip().replaceAll("/+$", "");
    }

    @GetMapping(value = "/robots.txt", produces = MediaType.TEXT_PLAIN_VALUE)
    public String robots() {
        return "User-agent: *\nAllow: /$\nAllow: /landing\nDisallow: /app/\nDisallow: /api/\n\nSitemap: " + base + "/sitemap.xml\n";
    }

    @GetMapping(value = "/sitemap.xml", produces = MediaType.APPLICATION_XML_VALUE)
    public String sitemap() {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                + "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"
                + "  <url><loc>" + base + "/</loc></url>\n"
                + "  <url><loc>" + base + "/privacy</loc></url>\n"
                + "  <url><loc>" + base + "/terms</loc></url>\n"
                + "</urlset>\n";
    }
}
