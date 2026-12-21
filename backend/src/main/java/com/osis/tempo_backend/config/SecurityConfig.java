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
    // 향후 AuthService.login()에서 authenticate()를 호출하면 위 Provider에 인증을 위임한다.
    // 현재는 Bean만 등록하며 로그인 API 또는 로그인 상태 유지 기능은 아직 구현하지 않는다.
    @Bean
    public AuthenticationManager authenticationManager(
            DaoAuthenticationProvider authenticationProvider
    ) {
        return new ProviderManager(authenticationProvider);
    }

    // SecurityFilterChain: Controller 실행 전 HTTP 요청의 접근 정책을 적용한다.
    // CSRF 보호는 기본 설정을 유지한다. permitAll은 CSRF 검사를 생략한다는 뜻이 아니다.
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http
    ) throws Exception {

        // 회원가입 POST 요청만 익명 접근을 허용하고, 아직 미구현인 나머지 API는 차단한다.
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers(
                        HttpMethod.POST,
                        "/api/auth/register"
                ).permitAll()
                .anyRequest().denyAll()
        );

        // 설정을 바탕으로 실제 보안 필터 체인을 생성한다.
        return http.build();
    }
}
