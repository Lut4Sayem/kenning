package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.SecurityConfig;
import com.knowledgeforge.knowledgeforge.user.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, GoogleLogin.class})
@TestPropertySource(properties = {"kf.google.client-id=test-id", "kf.google.client-secret=test-secret"})
class GoogleLoginTest {

    @MockitoBean AuthService authService;
    @MockitoBean AuthRateLimiter rateLimiter;
    @MockitoBean GoogleAccountService accounts;
    @MockitoBean com.knowledgeforge.knowledgeforge.demo.DemoService demo;
    @MockitoBean UserDetailsService userDetails;

    @Autowired MockMvc mvc;

    @Test
    void startKeepsNextAndGoesToGoogle() throws Exception {
        mvc.perform(get("/api/auth/providers")).andExpect(jsonPath("$.google").value(true));
        MvcResult start = mvc.perform(get("/api/auth/google").param("next", "/app/join/abc"))
                .andExpect(status().isFound()).andExpect(header().string("Location", "/oauth2/authorization/google")).andReturn();
        MockHttpSession session = (MockHttpSession) start.getRequest().getSession();
        assertThat(session.getAttribute(GoogleLogin.NEXT)).isEqualTo("/app/join/abc");
        mvc.perform(get("/oauth2/authorization/google").session(session))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", allOf(startsWith("https://accounts.google.com/"),
                        containsString("client_id=test-id"), containsString("redirect_uri=http://localhost/login/oauth2/code/google"))));
    }

    @Test
    void successLogsInAsTheKenningAccountAndReturnsToNext() throws Exception {
        User user = new User("Ayesha", "ayesha@example.com", null);
        when(accounts.findOrCreate(anyString(), anyString(), anyBoolean(), any())).thenReturn(user);
        when(userDetails.loadUserByUsername("ayesha@example.com")).thenReturn(
                org.springframework.security.core.userdetails.User.withUsername("ayesha@example.com").password("").roles("USER").build());
        OidcUser google = mock(OidcUser.class);
        when(google.getSubject()).thenReturn("g1");
        when(google.getEmail()).thenReturn("ayesha@example.com");
        when(google.getEmailVerified()).thenReturn(true);
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(google);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.getSession(true).setAttribute(GoogleLogin.NEXT, "/app/join/abc");
        MockHttpServletResponse response = new MockHttpServletResponse();
        GoogleLogin.onSuccess(accounts, userDetails, new HttpSessionSecurityContextRepository()).onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).isEqualTo("/app/join/abc");
        SecurityContext saved = (SecurityContext) request.getSession().getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY);
        assertThat(saved.getAuthentication().getName()).isEqualTo("ayesha@example.com"); // the rest of the app reads getName()
        assertThat(saved.getAuthentication().isAuthenticated()).isTrue();
        assertThat(request.getSession().getAttribute(GoogleLogin.NEXT)).isNull();
    }

    @Test
    void passwordAccountGoesToLoginAndIsLinkedByIt() throws Exception {
        var pending = new GoogleAccountService.Pending("g1", "ayesha@example.com");
        when(accounts.findOrCreate(any(), any(), anyBoolean(), any())).thenThrow(new GoogleAccountService.PasswordNeededException(pending));
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(mock(OidcUser.class));
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = (MockHttpSession) request.getSession(true);
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, new SecurityContextImpl(auth)); // what Spring saved
        session.setAttribute(GoogleLogin.NEXT, "/app/join/abc");
        MockHttpServletResponse response = new MockHttpServletResponse();
        GoogleLogin.onSuccess(accounts, userDetails, new HttpSessionSecurityContextRepository()).onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).isEqualTo("/app/login?google=link&next=%2Fapp%2Fjoin%2Fabc");
        assertThat(session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY)).isNull(); // not logged in yet

        when(authService.login(any(), any(), any())).thenReturn(new AuthController.UserResponse("u1", "Ayesha", "ayesha@example.com"));
        mvc.perform(post("/api/auth/login").session(session).contentType("application/json")
                .content("{\"email\":\"ayesha@example.com\",\"password\":\"pw\"}")).andExpect(status().isOk());
        verify(accounts).linkAfterPassword(pending, "ayesha@example.com");
        assertThat(session.getAttribute(GoogleLogin.PENDING)).isNull();
    }

    @ParameterizedTest
    @CsvSource(nullValues = "null", value = {"/app/b/1,/app/b/1", "null,/app/", "https://evil.test,/app/", "//evil.test,/app/", "/\\evil.test,/app/"})
    void nextStaysOnThisSite(String raw, String expected) {
        assertThat(GoogleLogin.safeNext(raw)).isEqualTo(expected);
    }
}
