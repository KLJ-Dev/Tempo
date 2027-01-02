package com.osis.tempo_backend.member.social;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.ClientAuthenticationMethod;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;

// 외부 서비스 등록 정보만 조립한다. 키는 서버 환경변수에서 읽고, 미설정 시 일반 로그인은 계속 동작한다.
@Configuration
@ConditionalOnProperty(name = "TEMPO_SOCIAL_ENABLED", havingValue = "true")
public class SocialClientConfig {
    @Bean
    public ClientRegistrationRepository clientRegistrationRepository(Environment env) {
        URI origin = URI.create(env.getRequiredProperty("TEMPO_PUBLIC_ORIGIN"));
        boolean local = "http".equals(origin.getScheme()) &&
                ("127.0.0.1".equals(origin.getHost()) || "localhost".equals(origin.getHost()));
        if ((!local && !"https".equals(origin.getScheme())) || origin.getHost() == null ||
                origin.getUserInfo() != null || origin.getQuery() != null || origin.getFragment() != null ||
                (!origin.getPath().isEmpty() && !"/".equals(origin.getPath()))) {
            throw new IllegalArgumentException("TEMPO_PUBLIC_ORIGIN은 HTTPS 사이트 origin이어야 합니다.");
        }
        String base = origin.getScheme() + "://" + origin.getRawAuthority();
        // 제네릭은 Spring의 ClientRegistrationRepository 생성 규격과 타입 안전성 때문에 필요하다.
        List<ClientRegistration> registrations = new ArrayList<>();
        ClientRegistration.Builder google = this.builder(env, "google", base);
        if (google != null) {
            registrations.add(google
                    .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_BASIC)
                    .scope("openid", "profile")
                    .authorizationUri("https://accounts.google.com/o/oauth2/v2/auth")
                    .tokenUri("https://oauth2.googleapis.com/token")
                    .jwkSetUri("https://www.googleapis.com/oauth2/v3/certs")
                    .issuerUri("https://accounts.google.com")
                    .userInfoUri("https://openidconnect.googleapis.com/v1/userinfo")
                    .userNameAttributeName("sub")
                    .build());
        }
        ClientRegistration.Builder naver = this.builder(env, "naver", base);
        if (naver != null) {
            registrations.add(naver
                    .authorizationUri("https://nid.naver.com/oauth2.0/authorize")
                    .tokenUri("https://nid.naver.com/oauth2.0/token")
                    .userInfoUri("https://openapi.naver.com/v1/nid/me")
                    .userNameAttributeName("response")
                    .build());
        }
        ClientRegistration.Builder kakao = this.builder(env, "kakao", base);
        if (kakao != null) {
            registrations.add(kakao
                    .authorizationUri("https://kauth.kakao.com/oauth/authorize")
                    .tokenUri("https://kauth.kakao.com/oauth/token")
                    .userInfoUri("https://kapi.kakao.com/v2/user/me")
                    .userNameAttributeName("id")
                    .build());
        }
        if (registrations.isEmpty()) throw new IllegalArgumentException("소셜 인증 Client ID/Secret을 설정해 주세요.");
        return new InMemoryClientRegistrationRepository(registrations);
    }

    private ClientRegistration.Builder builder(Environment env, String provider, String base) {
        String prefix = "TEMPO_" + provider.toUpperCase(java.util.Locale.ROOT);
        String id = env.getProperty(prefix + "_CLIENT_ID", "");
        String secret = env.getProperty(prefix + "_CLIENT_SECRET", "");
        if (id.isBlank() && secret.isBlank()) return null;
        if (id.isBlank() || secret.isBlank()) throw new IllegalArgumentException(provider + " 인증 설정이 불완전합니다.");
        return ClientRegistration.withRegistrationId(provider)
                .clientId(id)
                .clientSecret(secret)
                .clientAuthenticationMethod(ClientAuthenticationMethod.CLIENT_SECRET_POST)
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri(base + "/login/oauth2/code/" + provider)
                .clientName(provider);
    }
}
