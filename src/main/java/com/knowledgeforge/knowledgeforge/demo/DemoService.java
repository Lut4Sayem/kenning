package com.knowledgeforge.knowledgeforge.demo;

import com.knowledgeforge.knowledgeforge.attachment.AttachmentStorageService;
import com.knowledgeforge.knowledgeforge.common.UserRef;
import com.knowledgeforge.knowledgeforge.node.Node;
import com.knowledgeforge.knowledgeforge.node.NodeType;
import com.knowledgeforge.knowledgeforge.node.PublishState;
import com.knowledgeforge.knowledgeforge.node.RankKeys;
import com.knowledgeforge.knowledgeforge.node.TrashService;
import com.knowledgeforge.knowledgeforge.nodecontent.ContentFormat;
import com.knowledgeforge.knowledgeforge.nodecontent.NodeContent;
import com.knowledgeforge.knowledgeforge.nodecontent.NodeContentService;
import com.knowledgeforge.knowledgeforge.space.Space;
import com.knowledgeforge.knowledgeforge.space.SpaceRepository;
import com.knowledgeforge.knowledgeforge.space.SpaceService;
import com.knowledgeforge.knowledgeforge.team.Team;
import com.knowledgeforge.knowledgeforge.team.TeamMember;
import com.knowledgeforge.knowledgeforge.team.TeamMemberRepository;
import com.knowledgeforge.knowledgeforge.team.TeamRepository;
import com.knowledgeforge.knowledgeforge.team.TeamService;
import com.knowledgeforge.knowledgeforge.user.User;
import com.knowledgeforge.knowledgeforge.user.UserRepository;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * "Try the live demo": every visitor gets a guest account of their own with a sample team, so nobody can spoil the demo
 * for the next person. A guest and everything they made are deleted after 24 hours. Guests can't invite anyone or join
 * a team (see {@link User#refuseGuest}), so that delete never touches a real person's pages.
 */
@Service
public class DemoService {
    private static final Logger log = LoggerFactory.getLogger(DemoService.class);
    static final Duration LIFETIME = Duration.ofHours(24);

    /** One sample page or board, made by frontend/e2e/demo-content.spec.ts. parent: index in the list, or null. */
    record Sample(String title, boolean board, Integer parent, String color, List<String> tags, String state, String text) {}

    public record Guest(User user, String firstPageId) {}

    private final UserRepository users;
    private final SpaceService spaceService;
    private final SpaceRepository spaces;
    private final TeamRepository teams;
    private final TeamMemberRepository members;
    private final TeamService teamService;
    private final TrashService trash;
    private final AttachmentStorageService storage;
    private final MongoTemplate mongo;
    private final boolean enabled;
    private final int maxGuests;
    private final List<Sample> samples;

    public DemoService(UserRepository users, SpaceService spaceService, SpaceRepository spaces, TeamRepository teams,
                       TeamMemberRepository members, TeamService teamService, TrashService trash,
                       AttachmentStorageService storage, MongoTemplate mongo,
                       @Value("${kf.demo.enabled:true}") boolean enabled, @Value("${kf.demo.max-guests:200}") int maxGuests) throws IOException {
        this.users = users;
        this.spaceService = spaceService;
        this.spaces = spaces;
        this.teams = teams;
        this.members = members;
        this.teamService = teamService;
        this.trash = trash;
        this.storage = storage;
        this.mongo = mongo;
        this.enabled = enabled;
        this.maxGuests = maxGuests;
        try (InputStream in = new ClassPathResource("demo/pages.json").getInputStream()) {
            this.samples = JsonMapper.shared().readValue(in, new TypeReference<>() {});
        }
    }

    public boolean enabled() { return enabled; }

    /** False for a session whose guest was already purged, so that visitor can start a new demo. */
    public boolean accountExists(String email) { return users.findByEmail(email).isPresent(); }

    public Guest createGuest() {
        if (!enabled) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The demo is turned off");
        // keeps a flood of visitors inside the free database tier
        if (users.countByDemoExpiresAtNotNull() >= maxGuests) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The demo is full right now. Try again later, or create an account.");
        }
        Date now = new Date();
        // .invalid can never be a real address; no password, so nobody can log in to it again
        User user = new User("Guest", "guest-" + UUID.randomUUID() + "@demo.invalid", null);
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        user.setDemoExpiresAt(new Date(now.getTime() + LIFETIME.toMillis())); // from the first write, so a half-made guest is cleaned up too
        user = users.save(user);
        spaceService.createPersonalSpace(user.getId());

        Team team = new Team();
        team.setName("Thesis group");
        team.setDescription("Final-year project on campus bus tracking");
        team.setCreatedAt(now);
        team.setUpdatedAt(now);
        team.setCreatedBy(user.getId());
        team = teams.save(team);
        TeamMember member = new TeamMember();
        member.setTeamId(team.getId());
        member.setUserId(user.getId());
        member.setRole("ADMIN");
        member.setJoinedAt(now);
        members.save(member);
        Space space = new Space();
        space.setName("Bus tracker");
        space.setTeamId(team.getId());
        space.setOwnerType(Space.OwnerType.TEAM);
        space.setCreatedBy(user.getId());
        space.setCreatedAt(now);
        space.setUpdatedAt(now);
        space = spaces.save(space);
        return new Guest(user, addSamples(space, user, now));
    }

    /** Inserted in two calls, not page by page: the database is a network hop away. Returns the first page's id. */
    private String addSamples(Space space, User user, Date now) {
        UserRef by = new UserRef(user.getId(), user.getDisplayName(), null);
        List<String> ranks = RankKeys.spread(samples.size());
        List<Node> nodes = new ArrayList<>();
        List<NodeContent> contents = new ArrayList<>();
        for (Sample s : samples) {
            Node parent = s.parent() == null ? null : nodes.get(s.parent());
            Node n = new Node();
            n.setId(new ObjectId().toHexString());
            n.setSpaceId(space.getId());
            if (parent != null) {
                n.setParentId(parent.getId());
                List<String> ancestors = new ArrayList<>(parent.getAncestors());
                ancestors.add(parent.getId());
                n.setAncestors(ancestors);
            }
            n.setRank(ranks.get(nodes.size()));
            n.setType(s.board() ? NodeType.BOARD : NodeType.PAGE);
            n.setTitle(s.title());
            n.setColor(s.color());
            n.setTags(s.tags());
            n.setPublishState(PublishState.PUBLISHED);
            n.setCreatedBy(by);
            n.setUpdatedBy(by);
            n.setCreatedAt(now);
            n.setUpdatedAt(now);
            n.setContentUpdatedAt(now);
            nodes.add(n);

            NodeContent c = new NodeContent();
            c.setId(n.getId());
            c.setSpaceId(space.getId());
            c.setFormat(s.board() ? ContentFormat.YJS_BOARD_V1 : ContentFormat.YJS_BLOCKNOTE_V1);
            c.setState(Base64.getDecoder().decode(s.state()));
            c.setContentHash(NodeContentService.sha256(c.getState()));
            c.setText(s.text());
            c.setUpdatedAt(now);
            c.getSearch().setTitle(s.title());
            c.getSearch().setTags(s.tags());
            c.getSearch().setPublishState(PublishState.PUBLISHED);
            contents.add(c);
        }
        mongo.insertAll(nodes);
        mongo.insertAll(contents);
        return nodes.get(0).getId();
    }

    @Scheduled(cron = "0 30 * * * *", zone = "UTC")
    public void purgeExpired() {
        int n = 0;
        for (User guest : users.findByDemoExpiresAtBefore(new Date())) {
            try {
                purge(guest);
                n++;
            } catch (RuntimeException e) {
                log.warn("Purge of demo guest {} failed, will retry on the next run", guest.getId(), e);
            }
        }
        if (n > 0) log.info("Purged {} demo guests", n);
    }

    /** The account goes last, so a purge that fails halfway is found again by the next run. */
    private void purge(User guest) {
        members.findByUserId(guest.getId()).forEach(m -> teamService.purgeTeam(m.getTeamId()));
        spaces.findByOwnerUserId(guest.getId()).ifPresent(s -> {
            trash.purgeSpace(s.getId());
            spaces.delete(s);
        });
        storage.delete(guest.getPictureFileId());
        users.delete(guest);
    }
}
