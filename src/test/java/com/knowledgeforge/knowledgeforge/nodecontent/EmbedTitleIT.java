package com.knowledgeforge.knowledgeforge.nodecontent;

import com.knowledgeforge.knowledgeforge.collab.StoreRequest;
import com.knowledgeforge.knowledgeforge.node.CreateNodeRequest;
import com.knowledgeforge.knowledgeforge.node.NodeDTO;
import com.knowledgeforge.knowledgeforge.node.NodeType;
import com.knowledgeforge.knowledgeforge.node.UpdateNodeRequest;
import com.knowledgeforge.knowledgeforge.search.SearchResultDTO;
import com.knowledgeforge.knowledgeforge.search.SearchService;
import com.knowledgeforge.knowledgeforge.space.Space;
import com.knowledgeforge.knowledgeforge.support.NodeIntegrationTest;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class EmbedTitleIT extends NodeIntegrationTest {
    static final String STATE = "AAAA";

    @Autowired SearchService search;

    private NodeDTO board(String spaceId, String title) {
        return nodeService.create(spaceId, new CreateNodeRequest(null, title, null, NodeType.BOARD));
    }

    private void storeWithEmbeds(String pageId, List<String> embeds) {
        int epoch = mongo.findById(pageId, NodeContent.class).getContentEpoch();
        contentStore.storeFromCollab(pageId, new StoreRequest(0L, epoch, STATE, "page body", List.of(admin.getId()), null, embeds));
    }

    @SuppressWarnings("unchecked")
    private List<Document> embedsOf(String pageId) {
        Document c = mongo.getCollection("node_contents").find(new Document("_id", new ObjectId(pageId))).first();
        return (List<Document>) c.get("search", Document.class).get("embeds");
    }

    @Test
    void renamedBoardUpdatesEmbedTitle() throws Exception {
        NodeDTO b = board(space.getId(), "Plan");
        NodeDTO page = createPage("Notes");
        storeWithEmbeds(page.id(), List.of(b.id()));
        assertEquals("Plan", embedsOf(page.id()).get(0).getString("title"));

        nodeService.update(b.id(), new UpdateNodeRequest("Sprint map", null, null, null));

        assertEquals(List.of(new Document("id", b.id()).append("title", "Sprint map")), embedsOf(page.id()));
        assertEquals(1L, mongo.findById(page.id(), NodeContent.class).getRevision()); // content untouched
        List<SearchResultDTO> hits = search.search("Sprint", null, null, space.getId(), null);
        for (int i = 0; i < 120 && hits.stream().noneMatch(h -> page.id().equals(h.nodeId())); i++) { // index lag
            Thread.sleep(500);
            hits = search.search("Sprint", null, null, space.getId(), null);
        }
        assertTrue(hits.stream().anyMatch(h -> page.id().equals(h.nodeId())));
    }

    @Test
    void embedsIgnoreForeignIds() {
        Space other = new Space();
        other.setName("Other");
        other.setTeamId(team.getId());
        other.setOwnerType(Space.OwnerType.TEAM);
        other = spaces.save(other);
        NodeDTO foreign = board(other.getId(), "Elsewhere");
        NodeDTO aPage = createPage("Not a board");
        NodeDTO mine = board(space.getId(), "Mine");
        NodeDTO page = createPage("Notes");

        storeWithEmbeds(page.id(), List.of(foreign.id(), aPage.id(), "not-an-id", mine.id(), mine.id()));

        assertEquals(List.of(new Document("id", mine.id()).append("title", "Mine")), embedsOf(page.id()));
    }

    @Test
    void tagEditKeepsEmbeds() {
        NodeDTO b = board(space.getId(), "Plan");
        NodeDTO page = createPage("Notes");
        storeWithEmbeds(page.id(), List.of(b.id()));
        nodeService.update(page.id(), new UpdateNodeRequest("Notes 2", null, List.of("x"), null));
        assertEquals(1, embedsOf(page.id()).size());
    }
}
