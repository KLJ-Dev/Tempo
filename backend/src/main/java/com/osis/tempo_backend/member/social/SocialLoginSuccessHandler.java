package com.osis.tempo_backend.member.social;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import java.io.IOException;
import java.util.Map;
import java.util.UUID;

// Spring OAuth2Login 필터가 외부 인증을 검증한 후 호출하는 성공 처리 객체.
// 이미 검증된 provider/subject를 받아 Tempo DB 계정과 매핑하고, 외부 토큰 대신 자체 Session을 저장한다.
public class SocialLoginSuccessHandler implements AuthenticationSuccessHandler {
    private final SocialAccountService accounts;
    private final SecurityContextRepository contexts;
    private final OAuth2AuthorizedClientRepository clients;

    public SocialLoginSuccessHandler(SocialAccountService accounts, SecurityContextRepository contexts,
                                     OAuth2AuthorizedClientRepository clients) {
        this.accounts = accounts;
        this.contexts = contexts;
        this.clients = clients;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                        Authentication authentication) throws IOException {
        try {
            if (!(authentication instanceof OAuth2AuthenticationToken external)) {
                throw new BadCredentialsException("소셜 인증 결과를 확인할 수 없습니다.");
            }
            String provider = external.getAuthorizedClientRegistrationId();
            OAuth2User profile = external.getPrincipal();
            String id = null;
            String name = null;
            if ("google".equals(provider) && profile instanceof OidcUser oidc) {
                id = oidc.getSubject();
                name = oidc.getFullName();
            } else if ("naver".equals(provider)) {
                // Naver의 사용자 응답은 response 객체 안에 ID를 반환한다. Map의 제네릭은 외부 JSON 형식 때문에 필요하다.
                Object nested = profile.getAttributes().get("response");
                if (nested instanceof Map<?, ?> attributes) {
                    Object value = attributes.get("id");
                    if (value instanceof String text) id = text;
                    Object label = attributes.get("nickname");
                    if (label instanceof String text) name = text;
                }
            } else if ("kakao".equals(provider)) {
                Object value = profile.getAttributes().get("id");
                if (value instanceof Number || value instanceof String) id = value.toString();
            }
            // 인증에 성공했더라도 내부 계정 매핑이 실패하면 로그인을 허용하지 않는다.
            UUID userId = this.accounts.signIn(provider, id, name);
            this.clients.removeAuthorizedClient(provider, external, request, response);
            Authentication local = UsernamePasswordAuthenticationToken.authenticated(
                    "social:" + userId, null, AuthorityUtils.createAuthorityList("ROLE_USER"));
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(local);
            SecurityContextHolder.setContext(context);
            this.contexts.saveContext(context, request, response);
        } catch (RuntimeException exception) {
            SecurityContextHolder.clearContext();
            HttpSession session = request.getSession(false);
            if (session != null) session.invalidate();
            response.sendRedirect("/?workspace=login&socialError=1");
            return;
        }
        response.sendRedirect("/?workspace=main");
    }
}
