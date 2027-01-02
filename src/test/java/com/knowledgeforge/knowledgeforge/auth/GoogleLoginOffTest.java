package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Without the Google client id and secret (local runs, CI) the app starts and the button stays hidden. */
@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, GoogleLogin.class})
class GoogleLoginOffTest {

    @MockitoBean AuthService authService;
    @MockitoBean AuthRateLimiter rateLimiter;
    @MockitoBean GoogleAccountService accounts;
    @MockitoBean org.springframework.security.core.userdetails.UserDetailsService userDetails;
    @MockitoBean com.knowledgeforge.knowledgeforge.demo.DemoService demo;

    @Autowired MockMvc mvc;

    @Test
    void offWithoutCredentials() throws Exception {
        mvc.perform(get("/api/auth/providers")).andExpect(status().isOk()).andExpect(jsonPath("$.google").value(false));
        mvc.perform(get("/api/auth/google")).andExpect(status().isNotFound());
    }
}
