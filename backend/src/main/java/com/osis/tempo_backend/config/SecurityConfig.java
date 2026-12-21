package com.osis.tempo_backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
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

// @Configuration: 공통 보안 설정 클래스이며 @Bean 메서드의 반환 객체를 Spring에 등록한다.
@Configuration
public class SecurityConfig {

    // 회원가입에서 encode(), 로그인 인증에서 matches()를 사용하는 공통 해시 처리 객체다.
    // DelegatingPasswordEncoder는 해시의 알고리즘 식별자를 사용해 검증 방식을 선택한다.
    @Bean
    public PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories
                .createDelegatingPasswordEncoder();
    }

    // DB 기반 인증 Provider 등록: UserDetailsService로 회원정보를 조회하고
    // PasswordEncoder로 입력 비밀번호와 저장된 해시를 비교한다.
    // Bean 메서드 인자도 Spring이 주입하며, 현재 UserDetailsService 구현은 CustomUserDetailsService다.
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

    // AuthenticationManager는 인증 요청의 진입점이고 ProviderManager는 그 구현체다.
    // AuthService.login()에서 authenticate()를 호출하면 위 Provider에 인증을 위임한다.
    @Bean
    public AuthenticationManager authenticationManager(
            DaoAuthenticationProvider authenticationProvider
    ) {
        return new ProviderManager(authenticationProvider);
    }

    // SecurityContext는 인증 결과를 담는 객체다. Session과 현재 요청에 저장해 다음 요청에서 복원한다.
    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new DelegatingSecurityContextRepository(
                new RequestAttributeSecurityContextRepository(),
                new HttpSessionSecurityContextRepository()
        );
    }

    // CSRF 토큰의 서버 측 원본은 Session에 보관한다.
    // 브라우저는 GET /api/auth/csrf로 받은 토큰을 POST 요청 헤더에 넣어야 한다.
    @Bean
    public CsrfTokenRepository csrfTokenRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    // 직접 만든 로그인 Controller의 세션 고정 방어 및 CSRF 갱신 전략이다.
    @Bean
    public SessionAuthenticationStrategy sessionAuthenticationStrategy(
            CsrfTokenRepository csrfTokenRepository
    ) {
        return new CompositeSessionAuthenticationStrategy(List.of(
                new ChangeSessionIdAuthenticationStrategy(),
                new CsrfAuthenticationStrategy(csrfTokenRepository)
        ));
    }

    // HTTP 요청이 Controller에 도달하기 전 실행되는 보안 필터 체인이다.
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository securityContextRepository,
            CsrfTokenRepository csrfTokenRepository
    ) throws Exception {
        http
                // 같은 Repository를 Controller에도 주입하여 저장과 복원 방식을 일치시킨다.
                .securityContext(context -> context
                        .securityContextRepository(securityContextRepository)
                        .requireExplicitSave(true))
                // 인증/CSRF 등에 필요할 때만 Session을 생성한다.
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                // CSRF 보호를 끄지 않는다. 로그인/가입/로그아웃 POST도 토큰을 요구한다.
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokenRepository))
                // JSON API만 제공하므로 기본 폼 로그인과 HTTP Basic을 사용하지 않는다.
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, exception) ->
                                response.setStatus(401)))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/auth/csrf").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/me").authenticated()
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

        return http.build();
    }
}
