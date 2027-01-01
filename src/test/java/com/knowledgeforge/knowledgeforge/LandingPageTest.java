package com.knowledgeforge.knowledgeforge;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({LegacyRedirects.class, SeoController.class})
@Import(SecurityConfig.class)
@TestPropertySource(properties = "kf.public-url=https://kenning.example/")
class LandingPageTest {

    @Autowired
    MockMvc mvc;

    @Test
    void rootShowsTheLandingPageToAnyone() throws Exception {
        mvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("/landing.html"));
    }

    @Test
    void theLandingPageHasOneH1AndItsHeadTags() throws Exception {
        String html = new ClassPathResource("static/landing.html").getContentAsString(StandardCharsets.UTF_8);
        assertThat(html.split("<h1", -1)).hasSize(2);
        assertThat(html).doesNotContain("@kenning.demo@"); // the build filled the demo flag in
        assertThat(html).contains("<title>Kenning", "name=\"description\"", "rel=\"canonical\"", "og:image", "twitter:card", "<main", "<header", "<footer");
        assertThat(html).contains("href=\"/app/login\"", "href=\"/app/login?demo=1\"", "https://github.com/Lut4Sayem/kenning");
    }

    @Test
    void privacyAndTermsOpenWithoutALogin() throws Exception {
        for (String page : new String[]{"privacy", "terms"}) {
            mvc.perform(get("/" + page)).andExpect(status().isOk()).andExpect(forwardedUrl("/" + page + ".html"));
            mvc.perform(get("/" + page + ".html")).andExpect(status().isOk()).andExpect(content().string(containsString("<h1>")));
        }
    }

    @Test
    void robotsAndSitemapUseThePublicUrl() throws Exception {
        mvc.perform(get("/robots.txt")).andExpect(status().isOk())
                .andExpect(content().string(containsString("Sitemap: https://kenning.example/sitemap.xml")))
                .andExpect(content().string(containsString("Disallow: /api/")));
        mvc.perform(get("/sitemap.xml")).andExpect(status().isOk())
                .andExpect(content().string(containsString("<loc>https://kenning.example/</loc>")));
    }
}
