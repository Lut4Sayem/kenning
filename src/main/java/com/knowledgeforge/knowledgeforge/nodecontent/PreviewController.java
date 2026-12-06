package com.knowledgeforge.knowledgeforge.nodecontent;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Board thumbnails for page embeds. Written by an editor's browser, served locked down so it can never run anything. */
@RestController
public class PreviewController {
    static final String SVG = "image/svg+xml";
    static final String CSP = "default-src 'none'; style-src 'unsafe-inline'; font-src data:; sandbox";

    private final NodeContentService service;

    public PreviewController(NodeContentService service) {
        this.service = service;
    }

    @PutMapping(value = "/api/nodes/{id}/preview", consumes = SVG)
    public ResponseEntity<Void> put(@PathVariable String id, @RequestBody String svg) {
        service.putPreview(id, svg);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/nodes/{id}/preview")
    public ResponseEntity<String> get(@PathVariable String id) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(SVG + ";charset=UTF-8"))
                .header("Content-Security-Policy", CSP)
                .header("X-Content-Type-Options", "nosniff")
                .body(service.preview(id));
    }
}
