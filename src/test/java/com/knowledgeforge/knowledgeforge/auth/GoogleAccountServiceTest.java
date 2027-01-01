package com.knowledgeforge.knowledgeforge.auth;

import com.knowledgeforge.knowledgeforge.space.SpaceService;
import com.knowledgeforge.knowledgeforge.user.User;
import com.knowledgeforge.knowledgeforge.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GoogleAccountServiceTest {

    final UserRepository users = mock(UserRepository.class);
    final SpaceService spaces = mock(SpaceService.class);
    final GoogleAccountService service = new GoogleAccountService(users, spaces);

    @BeforeEach
    void setUp() {
        when(users.findByGoogleSub(anyString())).thenReturn(Optional.empty());
        when(users.findByEmail(anyString())).thenReturn(Optional.empty());
        when(users.save(any())).thenAnswer(i -> {
            User u = i.getArgument(0);
            if (u.getId() == null) u.setId("new");
            return u;
        });
    }

    @Test
    void newGoogleUserGetsAnAccountAndPersonalSpace() {
        User u = service.findOrCreate("g1", "ayesha@example.com", true, " Ayesha ");
        assertThat(u.getFullName()).isEqualTo("Ayesha");
        assertThat(u.getPasswordHash()).isNull();
        assertThat(u.getGoogleSub()).isEqualTo("g1");
        verify(spaces).createPersonalSpace("new");
    }

    @Test
    void passwordAccountIsLinkedOnlyAfterItsPassword() {
        User existing = new User("Ayesha", "ayesha@example.com", "hash");
        existing.setId("u1");
        when(users.findByEmail("ayesha@example.com")).thenReturn(Optional.of(existing));
        // registering never verified the address, so the email alone must not open or link the account
        var needed = catchThrowableOfType(GoogleAccountService.PasswordNeededException.class,
                () -> service.findOrCreate("g1", "ayesha@example.com", true, "Ayesha"));
        assertThat(existing.getGoogleSub()).isNull();

        service.linkAfterPassword(needed.pending(), "rafi@example.com"); // logged in to some other account
        verify(users, never()).save(any());

        service.linkAfterPassword(needed.pending(), "ayesha@example.com");
        assertThat(existing.getGoogleSub()).isEqualTo("g1");
        assertThat(existing.getPasswordHash()).isEqualTo("hash"); // the password keeps working
        verify(spaces, never()).createPersonalSpace(anyString());
    }

    @Test
    void knownGoogleIdWinsOverAChangedEmail() {
        User linked = new User("Ayesha", "old@example.com", null);
        when(users.findByGoogleSub("g1")).thenReturn(Optional.of(linked));
        assertThat(service.findOrCreate("g1", "new@example.com", true, "Ayesha")).isSameAs(linked);
        verify(users, never()).save(any());
    }

    @Test
    void unverifiedEmailIsRefused() {
        assertThatThrownBy(() -> service.findOrCreate("g1", "ayesha@example.com", false, "Ayesha")).isInstanceOf(IllegalArgumentException.class);
        verify(users, never()).save(any());
    }
}
