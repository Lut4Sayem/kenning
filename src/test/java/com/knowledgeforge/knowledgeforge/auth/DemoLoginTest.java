package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.SecurityConfig;
import com.knowledgeforge.knowledgeforge.demo.DemoService;
import com.knowledgeforge.knowledgeforge.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** "Try the live demo" works without a login or a CSRF token, and never replaces a real login. */
@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, GoogleLogin.class})
class DemoLoginTest {

    @MockitoBean AuthService authService;
    @MockitoBean AuthRateLimiter rateLimiter;
    @MockitoBean GoogleAccountService accounts;
    @MockitoBean UserDetailsService userDetails;
    @MockitoBean DemoService demo;

    @Autowired MockMvc mvc;

    private void guestReady() {
        when(demo.createGuest()).thenReturn(new DemoService.Guest(new User("Guest", "guest-1@demo.invalid", null), "p1"));
        when(userDetails.loadUserByUsername("guest-1@demo.invalid")).thenReturn(
                org.springframework.security.core.userdetails.User.withUsername("guest-1@demo.invalid").password("").roles("USER").build());
    }

    @Test
    void aVisitorIsSignedInAsANewGuest() throws Exception {
        guestReady();
        MockHttpSession session = (MockHttpSession) mvc.perform(post("/api/auth/demo"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.path").value("/app/p/p1")).andReturn().getRequest().getSession();
        SecurityContext saved = (SecurityContext) session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY);
        assertThat(saved.getAuthentication().getName()).isEqualTo("guest-1@demo.invalid");
    }

    @Test
    void someoneLoggedInKeepsTheirLogin() throws Exception {
        when(demo.accountExists("ayesha@example.com")).thenReturn(true);
        mvc.perform(post("/api/auth/demo").with(user("ayesha@example.com")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.path").value("/app/"));
        verify(demo, never()).createGuest();
    }

    @Test
    void aSessionOfADeletedGuestCanStartAgain() throws Exception {
        guestReady();
        mvc.perform(post("/api/auth/demo").with(user("guest-0@demo.invalid"))).andExpect(jsonPath("$.path").value("/app/p/p1"));
    }

    @Test
    void offMeansNotFound() throws Exception {
        when(demo.createGuest()).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "The demo is turned off"));
        mvc.perform(post("/api/auth/demo")).andExpect(status().isNotFound());
    }
}
