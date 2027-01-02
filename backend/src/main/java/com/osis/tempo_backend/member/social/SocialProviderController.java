package com.osis.tempo_backend.member.social;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// UI는 설정된 제공자만 활성화한다. Client ID/Secret을 응답하지 않는다.
@RestController
public class SocialProviderController {
    private final ObjectProvider<ClientRegistrationRepository> registrations;

    public SocialProviderController(ObjectProvider<ClientRegistrationRepository> registrations) {
        this.registrations = registrations;
    }

    @GetMapping("/api/auth/providers")
    public Providers providers() {
        ClientRegistrationRepository repository = this.registrations.getIfAvailable();
        if (repository == null) return new Providers(false, false, false);
        return new Providers(repository.findByRegistrationId("google") != null,
                repository.findByRegistrationId("naver") != null, repository.findByRegistrationId("kakao") != null);
    }

    public record Providers(boolean google, boolean naver, boolean kakao) {}
}
