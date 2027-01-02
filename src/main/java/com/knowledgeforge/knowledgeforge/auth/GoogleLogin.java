package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.context.SecurityContextRepository;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * "Continue with Google": on only when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.
 * After Google's callback the session holds the same login a password login makes (principal = email),
 * so the rest of the app never sees the difference.
 */
@Configuration
public class GoogleLogin {

    static final String NEXT = "kf.login.next";
    static final String PENDING = "kf.google.pending";
    static final String DEFAULT_NEXT = "/app/";

    @Bean
    @ConditionalOnExpression("'${kf.google.client-id:}' != '' and '${kf.google.client-secret:}' != ''")
    ClientRegistrationRepository googleClients(@Value("${kf.google.client-id}") String id, @Value("${kf.google.client-secret}") String secret) {
        return new InMemoryClientRegistrationRepository(
                CommonOAuth2Provider.GOOGLE.getBuilder("google").clientId(id).clientSecret(secret).build()); // scopes: openid, profile, email
    }

    public static AuthenticationSuccessHandler onSuccess(GoogleAccountService accounts, UserDetailsService userDetails, SecurityContextRepository repo) {
        return (request, response, authentication) -> {
            OidcUser google = (OidcUser) authentication.getPrincipal();
            User user;
            try {
                user = accounts.findOrCreate(google.getSubject(), google.getEmail(), Boolean.TRUE.equals(google.getEmailVerified()), google.getFullName());
            } catch (GoogleAccountService.PasswordNeededException e) {
                forget(repo, request, response);
                request.getSession().setAttribute(PENDING, e.pending());
                response.sendRedirect("/app/login?google=link&next=" + URLEncoder.encode(takeNext(request), StandardCharsets.UTF_8));
                return;
            } catch (IllegalArgumentException e) {
                forget(repo, request, response);
                response.sendRedirect("/app/login?google=error");
                return;
            }
            signIn(userDetails.loadUserByUsername(user.getEmail()), repo, request, response);
            response.sendRedirect(takeNext(request));
        };
    }

    public static AuthenticationFailureHandler onFailure() {
        return (request, response, e) -> response.sendRedirect("/app/login?google=error");
    }

    /** The same session a password login makes, for a user who was proven another way (Google, a new demo guest). */
    static void signIn(UserDetails details, SecurityContextRepository repo, HttpServletRequest request, HttpServletResponse response) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(details, null, details.getAuthorities()));
        SecurityContextHolder.setContext(context);
        repo.saveContext(context, request, response);
    }

    /** Spring saved the raw Google login before calling us; without a Kenning account it must not stay in the session. */
    private static void forget(SecurityContextRepository repo, HttpServletRequest request, HttpServletResponse response) {
        SecurityContextHolder.clearContext();
        repo.saveContext(SecurityContextHolder.createEmptyContext(), request, response);
    }

    /** Where to go after the login: the page the user asked for (set by /api/auth/google), once. */
    static String takeNext(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        Object next = session == null ? null : session.getAttribute(NEXT);
        if (session != null) session.removeAttribute(NEXT);
        return next instanceof String s ? s : DEFAULT_NEXT;
    }

    /** Same rules as the frontend's safeNext: a path on this site, never another origin. */
    static String safeNext(String raw) {
        if (raw == null || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\") || raw.chars().anyMatch(c -> c < 0x20)) return DEFAULT_NEXT;
        return raw;
    }
}
