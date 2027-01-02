package com.osis.tempo_backend.member;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import static org.junit.jupiter.api.Assertions.*;

// 가짜 Client ID/Secret으로 보안 필터의 설정 및 Redirect만 검증한다.
// 외부 서비스에 요청을 보내거나 토큰을 발급받지 않는다.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "TEMPO_SOCIAL_ENABLED=true",
        "TEMPO_PUBLIC_ORIGIN=https://tempo.example.test",
        "TEMPO_GOOGLE_CLIENT_ID=test-google", "TEMPO_GOOGLE_CLIENT_SECRET=test-google-secret",
        "TEMPO_NAVER_CLIENT_ID=test-naver", "TEMPO_NAVER_CLIENT_SECRET=test-naver-secret",
        "TEMPO_KAKAO_CLIENT_ID=test-kakao", "TEMPO_KAKAO_CLIENT_SECRET=test-kakao-secret"
})
@EnabledIfEnvironmentVariable(named = "TEMPO_AUTH_INTEGRATION_TEST", matches = "true")
class SocialOAuthConfigurationTest {
    @LocalServerPort int port;

    @Test
    void allRegisteredProvidersRedirectAndRejectInvalidCallback() throws Exception {
        CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient browser = HttpClient.newBuilder().cookieHandler(cookies)
                .followRedirects(HttpClient.Redirect.NEVER).build();
        HttpResponse<String> providers = this.get(browser, "/api/auth/providers");
        assertEquals(200, providers.statusCode());
        assertTrue(providers.body().contains("\"google\":true"));
        assertTrue(providers.body().contains("\"naver\":true"));
        assertTrue(providers.body().contains("\"kakao\":true"));
        String[] names = {"google", "naver", "kakao"};
        String[] domains = {"accounts.google.com", "nid.naver.com", "kauth.kakao.com"};
        for (int i = 0; i < names.length; i++) {
            HttpResponse<String> response = this.get(browser, "/oauth2/authorization/" + names[i]);
            assertEquals(302, response.statusCode());
            URI location = URI.create(response.headers().firstValue("location").orElseThrow());
            assertEquals(domains[i], location.getHost());
            assertTrue(location.getRawQuery().contains("state="));
            assertTrue(location.getRawQuery().contains("response_type=code"));
            assertTrue(location.getQuery().contains("redirect_uri=https://tempo.example.test/login/oauth2/code/" + names[i]));
            if ("google".equals(names[i])) assertTrue(location.getRawQuery().contains("nonce="));
        }
        HttpResponse<String> invalid = this.get(browser, "/login/oauth2/code/kakao?code=invalid&state=invalid");
        assertEquals(302, invalid.statusCode());
        assertTrue(invalid.headers().firstValue("location").orElse("").contains("socialError=1"));
        assertEquals(401, this.get(browser, "/api/auth/me").statusCode());
    }

    private HttpResponse<String> get(HttpClient browser, String path) throws Exception {
        URI uri = URI.create("http://127.0.0.1:" + this.port + path);
        return browser.send(HttpRequest.newBuilder(uri).GET().build(), HttpResponse.BodyHandlers.ofString());
    }
}
