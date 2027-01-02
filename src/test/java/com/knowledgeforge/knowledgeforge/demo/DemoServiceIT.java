package com.knowledgeforge.knowledgeforge.demo;

import com.knowledgeforge.knowledgeforge.node.CreateNodeRequest;
import com.knowledgeforge.knowledgeforge.node.Node;
import com.knowledgeforge.knowledgeforge.node.NodeDTO;
import com.knowledgeforge.knowledgeforge.nodecontent.NodeContent;
import com.knowledgeforge.knowledgeforge.space.Space;
import com.knowledgeforge.knowledgeforge.support.NodeIntegrationTest;
import com.knowledgeforge.knowledgeforge.team.TeamInviteService;
import com.knowledgeforge.knowledgeforge.team.TeamJoinRequestService;
import com.knowledgeforge.knowledgeforge.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;

import java.util.Date;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** The live demo: each visitor gets their own sample team, and only expired guests are ever deleted. */
class DemoServiceIT extends NodeIntegrationTest {
    @Autowired DemoService demo;
    @Autowired TeamInviteService invites;
    @Autowired TeamJoinRequestService joins;

    private List<Node> pagesOf(Space s) {
        return mongo.find(Query.query(Criteria.where("spaceId").is(s.getId())), Node.class);
    }

    private Space teamSpaceOf(User guest) {
        return spaces.findByTeamId(members.findByUserId(guest.getId()).get(0).getTeamId()).get(0);
    }

    @Test
    void everyGuestGetsTheirOwnSamplePages() {
        DemoService.Guest one = demo.createGuest(), two = demo.createGuest();
        assertNotEquals(one.firstPageId(), two.firstPageId());
        List<Node> pages = pagesOf(teamSpaceOf(one.user()));
        assertTrue(pages.size() > 3);
        for (Node p : pages) {
            NodeContent c = mongo.findById(p.getId(), NodeContent.class);
            assertTrue(c.getState().length > 0 && !c.getText().isBlank(), p.getTitle());
        }

        loginAs(one.user());
        assertEquals("Start here", nodeService.get(one.firstPageId()).title());
        assertEquals(403, statusOf(() -> nodeService.get(two.firstPageId())));
    }

    @Test
    void guestsCannotInviteOrJoin() {
        String code = invites.createTeamInvite(team.getId()).inviteCode();
        User guest = demo.createGuest().user();
        loginAs(guest);
        assertEquals(403, statusOf(() -> invites.createTeamInvite(members.findByUserId(guest.getId()).get(0).getTeamId())));
        assertEquals(403, statusOf(() -> joins.requestToJoin(code)));
    }

    @Test
    void thePurgeTakesExpiredGuestsAndNothingElse() {
        NodeDTO real = createPage("Real page");
        User fresh = demo.createGuest().user();
        User old = demo.createGuest().user();
        Space oldSpace = teamSpaceOf(old), oldPrivate = spaces.findByOwnerUserId(old.getId()).orElseThrow();
        loginAs(old);
        NodeDTO note = nodeService.create(oldPrivate.getId(), new CreateNodeRequest(null, "Private note", null));
        old = users.findById(old.getId()).orElseThrow();
        old.setDemoExpiresAt(new Date(System.currentTimeMillis() - 1000));
        users.save(old);

        demo.purgeExpired();

        assertTrue(users.findById(old.getId()).isEmpty());
        assertTrue(members.findByUserId(old.getId()).isEmpty());
        assertTrue(teams.findById(oldSpace.getTeamId()).isEmpty());
        assertTrue(spaces.findById(oldSpace.getId()).isEmpty() && spaces.findById(oldPrivate.getId()).isEmpty());
        assertTrue(pagesOf(oldSpace).isEmpty());
        assertNull(mongo.findById(note.id(), Node.class));
        assertNull(mongo.findById(note.id(), NodeContent.class));

        assertFalse(pagesOf(teamSpaceOf(fresh)).isEmpty());
        assertTrue(users.findById(admin.getId()).isPresent());
        assertNotNull(mongo.findById(real.id(), Node.class));
    }
}
