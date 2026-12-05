package com.knowledgeforge.knowledgeforge.nodecontent;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

class SvgSanitizerTest {
    @Test
    void rejectsDoctypeEntities() {
        String xxe = "<?xml version=\"1.0\"?><!DOCTYPE svg [<!ENTITY x SYSTEM \"file:///etc/passwd\">]>"
                + "<svg xmlns=\"http://www.w3.org/2000/svg\"><text>&x;</text></svg>";
        assertEquals(400, assertThrows(ResponseStatusException.class, () -> SvgSanitizer.clean(xxe)).getStatusCode().value());
    }

    @Test
    void rejectsNonSvgRoot() {
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> SvgSanitizer.clean("<html><body/></html>")).getStatusCode().value());
    }

    @Test
    void keepsEmbeddedFontStyle() {
        String css = "@font-face { font-family: Excalifont; src: url(data:font/woff2;base64,d09GMgABAAAAAA==); }";
        String out = SvgSanitizer.clean("<svg xmlns=\"http://www.w3.org/2000/svg\"><defs><style class=\"style-fonts\">" + css
                + "</style></defs><g clip-path=\"url(#c)\"><text>Hi</text></g></svg>");
        assertTrue(out.contains(css), out);
        assertTrue(out.contains("url(#c)"), out);
    }

    @Test
    void dropsOutsideUrlsInStyle() {
        String out = SvgSanitizer.clean("<svg xmlns=\"http://www.w3.org/2000/svg\"><style>@import 'http://x.test/a.css';"
                + " rect { fill: url(http://x.test/p) }</style><rect style=\"fill:url('http://x.test/q')\"/></svg>");
        assertFalse(out.contains("x.test"), out);
    }
}
