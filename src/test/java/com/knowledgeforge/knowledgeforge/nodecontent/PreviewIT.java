package com.knowledgeforge.knowledgeforge.nodecontent;

import com.knowledgeforge.knowledgeforge.node.CreateNodeRequest;
import com.knowledgeforge.knowledgeforge.node.NodeDTO;
import com.knowledgeforge.knowledgeforge.node.NodeType;
import com.knowledgeforge.knowledgeforge.nodeversion.NodeVersionService;
import com.knowledgeforge.knowledgeforge.support.NodeIntegrationTest;
import org.bson.Document;
import org.bson.types.Binary;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Arrays;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class PreviewIT extends NodeIntegrationTest {
    static final String SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"10\" height=\"10\"/></svg>";

    @Autowired NodeContentService contentService;
    @Autowired NodeVersionService versionService;
    @Autowired MockMvc mvc;

    private NodeDTO board() {
        return nodeService.create(space.getId(), new CreateNodeRequest(null, "Board", null, NodeType.BOARD));
    }

    private Document raw(String collection, String id) {
        return mongo.getCollection(collection).find(new Document("_id", new ObjectId(id))).first();
    }

    private static String b64(int bytes) {
        byte[] b = new byte[bytes];
        Arrays.fill(b, (byte) 3);
        return Base64.getEncoder().encodeToString(b);
    }

    @Test
    void previewRequiresEdit() {
        NodeDTO b = board();
        loginAs(newMember("VIEWER"));
        assertEquals(403, statusOf(() -> contentService.putPreview(b.id(), SVG)));
    }

    @Test
    void previewRejectsOver200KB() {
        NodeDTO b = board();
        String big = "<svg xmlns=\"http://www.w3.org/2000/svg\"><path d=\"" + "M0 0".repeat(52_000) + "\"/></svg>";
        assertEquals(413, statusOf(() -> contentService.putPreview(b.id(), big)));
        assertNull(raw("node_contents", b.id()).get("preview"));
    }

    @Test
    void previewSvgSanitized() throws Exception {
        NodeDTO b = board();
        contentService.putPreview(b.id(), "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" onload=\"alert(1)\">"
                + "<script>alert(2)</script><foreignObject><div>x</div></foreignObject>"
                + "<image href=\"http://evil.test/a.png\"/><image xlink:href=\"http://evil.test/b.png\"/>"
                + "<rect width=\"5\" height=\"5\" onclick=\"alert(3)\"/></svg>");
        String stored = contentService.preview(b.id());
        for (String gone : new String[]{"script", "alert", "foreignObject", "onload", "<image", "evil.test"})
            assertFalse(stored.contains(gone), gone + " should be gone: " + stored);
        assertTrue(stored.contains("<rect"));

        mvc.perform(get("/api/nodes/" + b.id() + "/preview").with(user(admin.getEmail())))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; font-src data:; sandbox"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    void previewNotForPages() {
        NodeDTO p = createPage("Page");
        assertEquals(400, statusOf(() -> contentService.putPreview(p.id(), SVG)));
        assertEquals(400, statusOf(() -> contentService.preview(p.id())));
    }

    @Test
    void missingPreviewIs404() {
        assertEquals(404, statusOf(() -> contentService.preview(board().id())));
    }

    @Test
    void restoreClearsPreview() {
        NodeDTO b = board();
        store(b.id(), 0, b64(10), "one");
        String v = versionService.name(b.id(), "first").id();
        contentService.putPreview(b.id(), SVG);
        versionService.restore(v);
        assertNull(raw("node_contents", b.id()).get("preview"));
        assertEquals(404, statusOf(() -> contentService.preview(b.id())));
    }

    @Test
    void previewNotInVersionSnapshot() {
        NodeDTO b = board();
        store(b.id(), 0, b64(10), "one");
        contentService.putPreview(b.id(), SVG);
        String v = versionService.name(b.id(), "named").id();
        Document version = raw("node_versions", v);
        assertFalse(version.containsKey("preview"));
        assertFalse(version.containsKey("previewUpdatedAt"));
        Binary boardState = raw("node_contents", b.id()).get("state", Binary.class);
        assertArrayEquals(boardState.getData(), version.get("state", Binary.class).getData());

        versionService.restore(v);
        assertNull(raw("node_contents", b.id()).get("preview"));
    }

    @Test
    void previewDoesNotCountTowardCap() {
        NodeDTO b = board();
        String preview = "<svg xmlns=\"http://www.w3.org/2000/svg\"><path d=\"" + "M0 0".repeat(50_000) + "\"/></svg>";
        contentService.putPreview(b.id(), preview);
        assertEquals(1, store(b.id(), 0, b64(4 * 1024 * 1024 - 1024), "").revision());
        contentService.putPreview(b.id(), SVG);
        Document c = raw("node_contents", b.id());
        assertEquals(1L, ((Number) c.get("revision")).longValue());
        assertNotNull(c.get("preview"));
        // the collab load and content GET never carry it
        assertFalse(contentService.contentFor(b.id()).toString().contains("<svg"));
    }
}
