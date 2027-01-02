package com.knowledgeforge.knowledgeforge;

import com.knowledgeforge.knowledgeforge.auth.GoogleAccountService;
import com.knowledgeforge.knowledgeforge.auth.GoogleLogin;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository securityContextRepository,
            ObjectProvider<ClientRegistrationRepository> googleClients,
            ObjectProvider<GoogleAccountService> googleAccounts,
            ObjectProvider<UserDetailsService> userDetails
    ) throws Exception {

        // "Continue with Google" only when its client id and secret are configured (GoogleLogin)
        if (googleClients.getIfAvailable() != null) {
            http.oauth2Login(oauth -> oauth
                    .loginPage("/app/login") // ours; otherwise Spring would serve its own page at /login
                    .successHandler(GoogleLogin.onSuccess(googleAccounts.getObject(), userDetails.getObject(), securityContextRepository))
                    .failureHandler(GoogleLogin.onFailure()));
        }

        // Plain (non-XOR) handler + null attribute name = token cookie is written on every response,
        // so JS can read XSRF-TOKEN and echo it in X-XSRF-TOKEN.
        CsrfTokenRequestAttributeHandler csrfHandler = new CsrfTokenRequestAttributeHandler();
        csrfHandler.setCsrfRequestAttributeName(null);

        return http
                .csrf(csrf -> csrf
                        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(csrfHandler)
                        // login/register have no session token yet; /internal/** has no session at all (X-Collab-Secret instead)
                        .ignoringRequestMatchers("/api/auth/login", "/api/auth/register", "/api/auth/demo", "/internal/**"))
                .securityContext(context -> context
                        .securityContextRepository(securityContextRepository)
                        .requireExplicitSave(true)
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/",
                                "/landing.html", "/landing.css", "/kenning-mark-cobalt.svg", "/og-image.png", // public landing page
                                "/privacy", "/privacy.html", "/terms", "/terms.html", // linked from Google's sign-in screen
                                "/robots.txt", "/sitemap.xml",
                                "/assets/**",
                                "/app", "/app/**", // React app shell; its data calls go through the protected /api/**
                                "/favicon.ico",
                                "/api/auth/register",
                                "/api/auth/login",
                                "/api/auth/demo",
                                "/api/auth/providers", "/api/auth/google", // Google sign-in: which buttons to show, and its start
                                "/oauth2/authorization/google", "/login/oauth2/code/google", // Google's redirect and callback (GoogleLogin)
                                "/login", "/register", "/login.html", "/register.html", "/dashboard.html", "/team.html", "/space.html", "/document.html", "/join.html", "/search.html", "/profile.html", // redirected to /app by LegacyRedirects
                                "/actuator/health", // uptime monitor; details are off (application.properties)
                                "/error", // so real errors (e.g. 500) aren't masked as 401 on public endpoints
                                "/google557de5fbfde00618.html",
                                "/internal/**" // collaboration service; CollabController checks X-Collab-Secret on every call

                        ).permitAll()
                        // invite preview: the login page names the team the link is for (QA-04); joining still needs a login
                        .requestMatchers(org.springframework.http.HttpMethod.GET, "/api/team-invites/*").permitAll()
                        .anyRequest().authenticated()
                )
                // ✅ CLEAN FIX: always return JSON for API auth failures instead of HTML redirects
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED); // 401
                            response.setContentType("application/json");
                            response.getWriter().write("{\"message\":\"Unauthorized\"}");
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN); // 403
                            response.setContentType("application/json");
                            response.getWriter().write("{\"message\":\"Forbidden\"}");
                        })
                )
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())
                .build();
    }
}