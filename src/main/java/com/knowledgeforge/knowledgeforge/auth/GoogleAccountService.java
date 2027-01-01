package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.space.SpaceService;
import com.knowledgeforge.knowledgeforge.user.User;
import com.knowledgeforge.knowledgeforge.user.UserRepository;
import org.springframework.stereotype.Service;

import java.util.Date;

/**
 * Finds the Kenning account for a Google sign-in, or makes one. An account that already has a password is never linked on
 * the email alone: registering does not verify the address, so whoever registered it first would keep a way in. Its
 * password has to be typed once (linkAfterPassword).
 */
@Service
public class GoogleAccountService {

    /** The Google identity waiting for a password login to prove the Kenning account is the same person's. */
    public record Pending(String sub, String email) implements java.io.Serializable {}

    public static class PasswordNeededException extends RuntimeException {
        private final transient Pending pending;
        PasswordNeededException(Pending pending) { super("This email already has a password account"); this.pending = pending; }
        public Pending pending() { return pending; }
    }

    private final UserRepository users;
    private final SpaceService spaces;

    public GoogleAccountService(UserRepository users, SpaceService spaces) {
        this.users = users;
        this.spaces = spaces;
    }

    public User findOrCreate(String sub, String email, boolean emailVerified, String name) {
        if (sub == null || sub.isBlank()) throw new IllegalArgumentException("Google sent no account id");
        User bySub = users.findByGoogleSub(sub).orElse(null);
        if (bySub != null) return bySub;
        // an unverified address could belong to someone else's Kenning account
        if (email == null || email.isBlank() || !emailVerified) throw new IllegalArgumentException("Google account has no verified email");

        User user = users.findByEmail(email).orElse(null);
        if (user != null) {
            if (user.getGoogleSub() != null) throw new IllegalArgumentException("This email is linked to another Google account");
            throw new PasswordNeededException(new Pending(sub, email));
        }
        user = new User(name == null || name.isBlank() ? null : name.trim(), email, null);
        user.setGoogleSub(sub);
        user.setCreatedAt(new Date());
        user.setUpdatedAt(new Date());
        User saved = users.save(user);
        spaces.createPersonalSpace(saved.getId());
        return saved;
    }

    /** Called after a correct password: links only the account the Google email belongs to. */
    public void linkAfterPassword(Pending pending, String loggedInEmail) {
        if (!pending.email().equals(loggedInEmail)) return;
        users.findByEmail(loggedInEmail).filter(u -> u.getGoogleSub() == null).ifPresent(u -> {
            u.setGoogleSub(pending.sub());
            u.setUpdatedAt(new Date());
            users.save(u);
        });
    }
}
