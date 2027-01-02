package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.demo.DemoService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Autowired
    private AuthService authService;

    @Autowired
    private AuthRateLimiter rateLimiter;

    @Autowired
    private ObjectProvider<ClientRegistrationRepository> googleClients;

    @Autowired
    private GoogleAccountService googleAccounts;

    @Autowired
    private DemoService demo;

    @Autowired
    private UserDetailsService userDetails;

    @Autowired
    private SecurityContextRepository securityContextRepository;

    public record Providers(boolean google, boolean demo) {}

    public record DemoStart(String path) {}

    /** Which sign-in buttons the login page shows. */
    @GetMapping("/providers")
    public Providers providers() {
        return new Providers(googleClients.getIfAvailable() != null, demo.enabled());
    }

    /** Starts "Continue with Google", remembering where to land afterwards (e.g. an invite link). */
    @GetMapping("/google")
    public void google(@RequestParam(required = false) String next, HttpServletRequest request, HttpServletResponse response) throws java.io.IOException {
        if (googleClients.getIfAvailable() == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Google sign-in is not set up");
        request.getSession(true).setAttribute(GoogleLogin.NEXT, GoogleLogin.safeNext(next));
        response.sendRedirect("/oauth2/authorization/google");
    }

    /** "Try the live demo": signs the visitor in as a new guest with sample pages. Someone already logged in keeps their login. */
    @PostMapping("/demo")
    public DemoStart demo(Authentication current, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        if (current != null && demo.accountExists(current.getName())) return new DemoStart(GoogleLogin.DEFAULT_NEXT);
        rateLimiter.check("demo", httpRequest.getRemoteAddr());
        DemoService.Guest guest = demo.createGuest();
        GoogleLogin.signIn(userDetails.loadUserByUsername(guest.user().getEmail()), securityContextRepository, httpRequest, httpResponse);
        return new DemoStart("/app/p/" + guest.firstPageId());
    }

    @PostMapping("/register")
    public UserResponse register(@RequestBody RegisterRequest request, HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        rateLimiter.check("register", httpRequest.getRemoteAddr());
        authService.register(request);
        // Signed in straight away (QA-01), through the same path as a normal login.
        AuthService.LoginRequest login = new AuthService.LoginRequest();
        login.setEmail(request.getEmail());
        login.setPassword(request.getPassword());
        return authService.login(login, httpRequest, httpResponse);
    }

    @PostMapping("/login")
    public UserResponse login(
            @RequestBody AuthService.LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        String ip = httpRequest.getRemoteAddr();
        rateLimiter.assertLoginAllowed(ip, request.getEmail());
        try {
            UserResponse user = authService.login(request, httpRequest, httpResponse);
            // the password just proved this account is the same person's as the waiting Google one
            if (httpRequest.getSession().getAttribute(GoogleLogin.PENDING) instanceof GoogleAccountService.Pending pending) {
                httpRequest.getSession().removeAttribute(GoogleLogin.PENDING);
                googleAccounts.linkAfterPassword(pending, user.getEmail());
            }
            return user;
        } catch (AuthenticationException e) {
            rateLimiter.recordLoginFailure(ip, request.getEmail());
            throw e;
        }
    }

    public static class UserResponse {
        private String id;
        private String fullName;
        private String email;

        public UserResponse(String id, String fullName, String email) {
            this.id = id;
            this.fullName = fullName;
            this.email = email;
        }

        public String getId() {
            return id;
        }

        public String getFullname() {
            return fullName;
        }

        public String getEmail() {
            return email;
        }
    }

    public static class RegisterRequest {
        private String fullName;
        private String  email;
        private String  password;

        public String getFullName() {
            return fullName;
        }

        public String getEmail() {
            return email;
        }

        public String getPassword() {
            return password;
        }

        public void setFullName(String fullName) {
            this.fullName = fullName;
        }

        public void setEmail(String email) {
            this.email = email;
        }

        public void setPassword(String password) {
            this.password = password;
        }
    }
}