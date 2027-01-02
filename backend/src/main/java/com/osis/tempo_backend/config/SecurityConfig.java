package com.osis.tempo_backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.DelegatingSecurityContextRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import java.util.List;
import com.osis.tempo_backend.member.social.SocialAccountService;
import com.osis.tempo_backend.member.social.SocialLoginSuccessHandler;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.configurers.oauth2.client.OAuth2LoginConfigurer;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.HttpSessionOAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.client.endpoint.RestClientAuthorizationCodeTokenResponseClient;
import org.springframework.security.oauth2.client.endpoint.OAuth2AuthorizationCodeGrantRequest;
import org.springframework.core.convert.converter.Converter;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

// @Configuration: 공통 보안 설정 클래스이며 @Bean 메서드의 반환 객체를 Spring에 등록한다.
// 이 파일은 서버 시작 시 객체를 조립한다. 로그인 요청마다 @Bean 메서드를 처음부터 실행하지 않는다.
@Configuration
public class SecurityConfig {

    // CSRF/인가 실패는 오류 페이지로 재디스패치하지 않고 HTTP 403으로 응답한다.
    private static class ApiAccessDeniedHandler implements AccessDeniedHandler {
        @Override
        public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException exception) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        }
    }

    // 회원가입에서 encode(), 로그인 인증에서 matches()를 사용하는 공통 해시 처리 객체다.
    // DelegatingPasswordEncoder는 해시의 알고리즘 식별자를 사용해 검증 방식을 선택한다.
    // 사용처: AuthService.register() 및 DaoAuthenticationProvider. Spring이 반환 객체를 타입으로 주입한다.
    @Bean
    public PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories
                .createDelegatingPasswordEncoder();
    }

    // Provider는 실제 검증 담당자다. 조회 방법과 해시 비교 방법을 별도 객체로 전달받는다.
    // DB 기반 인증 Provider 등록: UserDetailsService로 회원정보를 조회하고
    // PasswordEncoder로 입력 비밀번호와 저장된 해시를 비교한다.
    // Bean 메서드 인자도 Spring이 주입하며, 현재 UserDetailsService 구현은 CustomUserDetailsService다.
    // 사용처: authenticationManager()의 매개변수. UserDetailsService는 DB 조회, PasswordEncoder는 해시 검증 담당이다.
    @Bean
    public DaoAuthenticationProvider authenticationProvider(
            UserDetailsService userDetailsService,
            PasswordEncoder passwordEncoder
    ) {
        DaoAuthenticationProvider provider =
                new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        return provider;
    }

    // 공통 인터페이스를 사용하는 이유는 인증 호출부가 구체적인 검증 방식에 의존하지 않도록 하기 위해서다.
    // AuthenticationManager는 인증 요청의 진입점이고 ProviderManager는 그 구현체다.
    // AuthService.login()에서 authenticate()를 호출하면 위 Provider에 인증을 위임한다.
    // 사용처: AuthService 생성자. ProviderManager는 등록된 Provider에 인증 요청을 전달한다.
    @Bean
    public AuthenticationManager authenticationManager(
            DaoAuthenticationProvider authenticationProvider
    ) {
        // 생성자에 전달한 Provider가 실제 인증을 수행한다. C#에서 인터페이스의 구현체를 주입하는 원리와 같다.
        return new ProviderManager(authenticationProvider);
    }

    // SecurityContext는 인증 결과를 담는 객체다. Session과 현재 요청에 저장해 다음 요청에서 복원한다.
    // 사용처: AuthController의 saveContext()와 SecurityFilterChain의 인증 복원.
    @Bean
    public SecurityContextRepository securityContextRepository() {
        // 현재 요청용 저장소 + 서버 Session 저장소를 결합한다.
        // 브라우저는 인증 객체가 아니라 Session ID 쿠키를 전달한다.
        return new DelegatingSecurityContextRepository(
                new RequestAttributeSecurityContextRepository(),
                new HttpSessionSecurityContextRepository()
        );
    }

    // CSRF 토큰의 서버 측 원본은 Session에 보관한다.
    // 브라우저는 GET /api/auth/csrf로 받은 토큰을 POST 요청 헤더에 넣어야 한다.
    // 사용처: SecurityFilterChain의 CSRF 검사 및 SessionAuthenticationStrategy의 기존 토큰 폐기.
    @Bean
    public CsrfTokenRepository csrfTokenRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    // 직접 만든 로그인 Controller의 세션 고정 방어 및 CSRF 갱신 전략이다.
    // 사용처: AuthController.login()의 onAuthentication(). 로그인 성공 직후 세션 ID 변경과 CSRF 토큰 폐기를 수행한다.
    @Bean
    public SessionAuthenticationStrategy sessionAuthenticationStrategy(
            CsrfTokenRepository csrfTokenRepository
    ) {
        // 첫 전략은 Session ID를 바꿔 고정 공격을 방어하고, 두 번째는 기존 CSRF 토큰을 교체한다.
        // AuthController가 직접 인증하므로 이 전략도 Controller에서 명시적으로 호출한다.
        return new CompositeSessionAuthenticationStrategy(List.of(
                new ChangeSessionIdAuthenticationStrategy(),
                new CsrfAuthenticationStrategy(csrfTokenRepository)
        ));
    }

    // HTTP 요청이 Controller에 도달하기 전 실행되는 보안 필터 체인이다.
    // 사용처: Spring Security가 HTTP 요청마다 자동 적용한다. HttpSecurity는 보안 규칙을 조립하는 빌더다.
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository securityContextRepository,
            CsrfTokenRepository csrfTokenRepository,
            ObjectProvider<ClientRegistrationRepository> registrations,
            SocialAccountService socialAccounts
    ) throws Exception {
        http
                // 같은 Repository를 Controller에도 주입하여 저장과 복원 방식을 일치시킨다.
                // requireExplicitSave(true): 직접 인증한 Controller가 Context 저장을 명시적으로 요청해야 한다.
                .securityContext(context -> context
                        .securityContextRepository(securityContextRepository)
                        .requireExplicitSave(true))
                // 인증/CSRF 등에 필요할 때만 Session을 생성한다.
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                // CSRF 보호를 끄지 않는다. 로그인/가입/로그아웃 POST도 토큰을 요구한다.
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokenRepository))
                // JSON API만 제공하므로 기본 폼 로그인과 HTTP Basic을 사용하지 않는다.
                // 정해진 AuthController.login()에만 이메일/비밀번호 인증 처리를 연결한다.
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, exception) ->
                                response.setStatus(401))
                        .accessDeniedHandler(new ApiAccessDeniedHandler()))
                // 인증은 누구인지 확인하는 것, 인가는 어떤 요청을 허용할지 결정하는 것이다.
                // permitAll은 접근 허용이며 CSRF 검사를 생략한다는 의미는 아니다.
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/auth/csrf", "/api/auth/providers").permitAll()
                        .requestMatchers(HttpMethod.GET, "/oauth2/authorization/*", "/login/oauth2/code/*").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/me").authenticated()
                        // Chapter API는 세션 인증이 필요하다. 실제 소유권은 ChapterService에서 확인한다.
                        .requestMatchers(HttpMethod.GET, "/api/chapters", "/api/chapters/*").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/chapters").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/api/chapters/*").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/chapters/*").authenticated()
                        // Folder API의 세션/CSRF 보호를 유지한다. 소유권은 FolderService에서 확인한다.
                        .requestMatchers(HttpMethod.GET, "/api/chapters/*/folders", "/api/chapters/*/folders/*").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/chapters/*/folders").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/api/chapters/*/folders/*").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/chapters/*/folders/*").authenticated()
                        // Moment API 인증 및 CSRF 유지. 소유권은 MomentService가 검사한다.
                        .requestMatchers(HttpMethod.GET, "/api/chapters/*/moments", "/api/chapters/*/moments/*").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/chapters/*/moments").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/api/chapters/*/moments/*").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/chapters/*/moments/*").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/explorer").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/explorer", "/api/explorer/drop").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/api/explorer/*").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/explorer/*").authenticated()
                        // Workspace는 세션 회원의 소유권으로 설정·내용에 접근한다.
                        .requestMatchers(HttpMethod.GET, "/api/workspace/settings", "/api/workspace/preferences", "/api/workspace/moments/*").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/workspace/preferences", "/api/workspace/moments/*").authenticated()
                        // 아직 소유권 검사를 만들지 않은 회원/업무 API는 기존처럼 차단한다.
                        .anyRequest().denyAll())
                // LogoutFilter가 POST 요청의 Session과 인증정보를 지운다.
                .logout(logout -> logout
                        .logoutUrl("/api/auth/logout")
                        .invalidateHttpSession(true)
                        .clearAuthentication(true)
                        .deleteCookies("JSESSIONID")
                        .logoutSuccessHandler((request, response, authentication) ->
                                response.setStatus(204)));

        // 외부 인증 설정이 없으면 기존 일반 로그인만 동작한다.
        ClientRegistrationRepository clients = registrations.getIfAvailable();
        if (clients != null) {
            HttpSessionOAuth2AuthorizedClientRepository authorizedClients =
                    new HttpSessionOAuth2AuthorizedClientRepository();
            SocialLoginSuccessHandler handler =
                    new SocialLoginSuccessHandler(socialAccounts, securityContextRepository, authorizedClients);
            // Spring Security의 Customizer 규격에 필요한 제네릭만 사용한다. 기존 DSL은 보존한다.
            http.oauth2Login(new Customizer<OAuth2LoginConfigurer<HttpSecurity>>() {
                @Override
                public void customize(OAuth2LoginConfigurer<HttpSecurity> login) {
                    login.clientRegistrationRepository(clients);
                    login.authorizedClientRepository(authorizedClients);
                    login.successHandler(handler);
                    // Naver token API는 state도 전달한다. 그 외 표준 파라미터는 Spring이 구성한다.
                    RestClientAuthorizationCodeTokenResponseClient tokenClient = new RestClientAuthorizationCodeTokenResponseClient();
                    tokenClient.addParametersConverter(new Converter<OAuth2AuthorizationCodeGrantRequest, MultiValueMap<String, String>>() {
                        @Override
                        public MultiValueMap<String, String> convert(OAuth2AuthorizationCodeGrantRequest request) {
                            MultiValueMap<String, String> values = new LinkedMultiValueMap<>();
                            if ("naver".equals(request.getClientRegistration().getRegistrationId())) {
                                values.add("state", request.getAuthorizationExchange().getAuthorizationRequest().getState());
                            }
                            return values;
                        }
                    });
                    login.tokenEndpoint(new Customizer<OAuth2LoginConfigurer<HttpSecurity>.TokenEndpointConfig>() {
                        @Override
                        public void customize(OAuth2LoginConfigurer<HttpSecurity>.TokenEndpointConfig endpoint) {
                            endpoint.accessTokenResponseClient(tokenClient);
                        }
                    });
                    login.failureUrl("/?workspace=login&socialError=1");
                }
            });
        }
        return http.build();
    }
}
